/* HBCL · Lot « activite » : fréquentation du site et « Supporter du mois ».
   - Chaque visite (nouvelle session après 30 min d'absence) compte +1 dans stats/{jour} (visiteurs et membres).
   - Pour les membres connectés : activity/{compte}_{mois} = visites, jours de présence, temps passé (page visible et active ;
     sur la page Direct on compte même sans toucher l'écran ; plafond de 2 h par jour pour rester honnête).
   - Les écritures sont groupées (toutes les 2 min et quand on quitte la page) pour ménager le quota gratuit.
   - Console de suivi pour les admins (page Admin) ; le gagnant de chaque mois terminé est gardé dans config/activity
     (seul son nom est public : 👑 Supporter du mois, carte à collectionner s'il a une fiche joueur). */
"use strict";

const ACT = {started:false, sec:0, secDay:0, lastInput:Date.now(), visitNew:false, memberDone:false, flushing:false};
const actYm = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const ACT_CAP = 7200, ACT_FLUSH = 120, ACT_IDLE = 5 * 60e3;

/* Jules (super admin) n'est pas compté : sinon c'est de la triche ! Retenu sur l'appareil dès qu'il se connecte,
   pour que même ses visites avant connexion ne comptent plus. */
const actOff = () => { if (ACT.off) return true; try { return localStorage.getItem("hbcl-act-off") === "1"; } catch(e){ return false; } };
function actHook(){
  if (!feat("activite") || !Store.fb) return;
  if (AUTH.user && isSuper() && !ACT.off){ ACT.off = true; ACT.sec = 0; try { localStorage.setItem("hbcl-act-off", "1"); } catch(e){} }
  if (actOff()) return;
  if (!ACT.started){
    ACT.started = true;
    let last = 0; try { last = +localStorage.getItem("hbcl-act-last") || 0; localStorage.setItem("hbcl-act-last", Date.now()); } catch(e){}
    ACT.visitNew = Date.now() - last > 30 * 60e3;
    if (ACT.visitNew) actStat({visits:1});
    for (const ev of ["pointerdown", "keydown", "scroll", "touchstart"]) addEventListener(ev, () => { ACT.lastInput = Date.now(); }, {passive:true});
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") actFlush(); else ACT.lastInput = Date.now(); });
    addEventListener("pagehide", actFlush);
    setInterval(actTick, 15000);
  }
  // Jules (super admin) est compté mais hors concours : son compte est noté dans config/activity (exclude)
  if (AUTH.user && isSuper() && S.teamCfg && !actExcl().includes(AUTH.user.uid) && !ACT.exclSaved){
    ACT.exclSaved = true; Store.put("config", "activity", {winners:actWinners(), exclude:[...actExcl(), AUTH.user.uid]}).catch(() => { ACT.exclSaved = false; });
  }
  // la visite d'un membre : comptée dès que son compte est connu
  if (ACT.visitNew && !ACT.memberDone && AUTH.user){ ACT.memberDone = true; actStat({members:1}); actWrite(1); }
}
function actTick(){
  if (actOff()) return;
  try { localStorage.setItem("hbcl-act-last", Date.now()); } catch(e){}
  if (document.visibilityState !== "visible") return;
  if (Date.now() - ACT.lastInput > ACT_IDLE && S.route.view !== "direct") return;
  const k = "hbcl-act-" + todayIso(); let done = 0; try { done = +localStorage.getItem(k) || 0; } catch(e){}
  if (done >= ACT_CAP) return;
  try { localStorage.setItem(k, done + 15); } catch(e){}
  ACT.sec += 15;
  if (ACT.sec >= ACT_FLUSH) actFlush();
}
async function actStat(inc){
  if (actOff()) return;
  try { const {fs, db} = Store.fb, d = {};
    for (const [k, v] of Object.entries(inc)) d[k] = fs.increment(v);
    await fs.setDoc(fs.doc(db, "stats", todayIso()), d, {merge:true}); } catch(e){}
}
async function actWrite(visit){
  if (actOff()) return;
  const u = AUTH.user; if (!u || !u.uid) return;
  const sec = Math.min(ACT.sec, 600); ACT.sec -= sec;
  try { const {fs, db} = Store.fb, ym = actYm();
    const d = {uid:u.uid, ym, name:myName().slice(0, 40), pid:AUTH.pid || null, last:Date.now(), days:fs.arrayUnion(+todayIso().slice(8))};
    if (visit) d.visits = fs.increment(1);
    if (sec) d.seconds = fs.increment(sec);
    await fs.setDoc(fs.doc(db, "activity", `${u.uid}_${ym}`), d, {merge:true});
  } catch(e){ ACT.sec += sec; }
}
async function actFlush(){
  if (ACT.flushing || !ACT.sec || !Store.fb) return; ACT.flushing = true;
  const sec = Math.min(ACT.sec, 600);
  try { if (AUTH.user) await actWrite(0); else { ACT.sec -= sec; await actStat({seconds:sec}); return; } await actStat({seconds:sec}); }
  finally { ACT.flushing = false; }
}

/* ---- gagnants publics ---- */
const actWinners = () => (S.actCfg && S.actCfg.winners) || {};
const actExcl = () => (S.actCfg && S.actCfg.exclude) || [];   // comptés mais hors concours (pas de 👑 Supporter du mois)
const actWinsOf = pid => Object.values(actWinners()).filter(w => w.pid === pid).length;
function actRank(list){
  return [...list].sort((a, b) => (b.seconds || 0) - (a.seconds || 0) || (b.days || []).length - (a.days || []).length);
}
async function actSaveWinners(acts){
  const cur = actYm(), have = actWinners(), add = {};
  const months = [...new Set(acts.map(a => a.ym))].filter(ym => ym < cur && !have[ym]);
  for (const ym of months){ const w = actRank(acts.filter(a => a.ym === ym && (a.seconds || 0) >= 60 && !actExcl().includes(a.uid)))[0];
    if (w) add[ym] = {uid:w.uid, name:w.name || "?", pid:w.pid || null, seconds:w.seconds || 0, days:(w.days || []).length}; }
  if (!Object.keys(add).length) return;
  try { await Store.put("config", "activity", {winners:{...have, ...add}, exclude:actExcl()}); } catch(e){}
}

/* ---- console (page Admin) ---- */
async function actLoad(){
  if (!isAdmin() || S.actData === "loading") return;
  S.actData = "loading";
  try { const [stats, acts] = await Promise.all([Store.getAll("stats"), Store.getAll("activity")]); S.actData = {stats, acts, at:Date.now()}; actSaveWinners(acts); }
  catch(e){ S.actData = {stats:[], acts:[], err:true}; }
  safeRender();
}
const fmtDur = s => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`; };
function actConsole(){
  if (!feat("activite")) return "";
  if (!S.actData){ actLoad(); return `<div class="section"><h3>📊 Fréquentation</h3><div class="empty">Chargement…</div></div>`; }
  if (S.actData === "loading") return `<div class="section"><h3>📊 Fréquentation</h3><div class="empty">Chargement…</div></div>`;
  const {stats, acts} = S.actData, cur = actYm();
  const months = [...new Set([cur, ...stats.map(s => s.id.slice(0, 7)), ...acts.map(a => a.ym)])].sort().reverse();
  const years = [...new Set(months.map(m => m.slice(0, 4)))];
  const per = S.ui.actPer || cur, isYear = per.length === 4;
  const inPer = k => k.startsWith(per);
  const st = stats.filter(s => inPer(s.id)), ac = acts.filter(a => inPer(a.ym));
  const sum = (arr, k) => arr.reduce((a, x) => a + (x[k] || 0), 0);
  // par membre (sur l'année : cumul des mois)
  const by = {}; for (const a of ac){ const x = by[a.uid] ||= {uid:a.uid, name:a.name, pid:a.pid, visits:0, seconds:0, days:0, last:0};
    x.visits += a.visits || 0; x.seconds += a.seconds || 0; x.days += (a.days || []).length; x.last = Math.max(x.last, a.last || 0); x.name = a.name || x.name; x.pid = a.pid || x.pid; }
  const all = actRank(Object.values(by)), rows = all.filter(r => !actExcl().includes(r.uid)), hc = all.filter(r => actExcl().includes(r.uid));
  // barres : par jour (mois) ou par mois (année)
  const buckets = isYear ? Array.from({length:12}, (_, i) => `${per}-${String(i + 1).padStart(2, "0")}`)
    : Array.from({length:new Date(+per.slice(0, 4), +per.slice(5), 0).getDate()}, (_, i) => `${per}-${String(i + 1).padStart(2, "0")}`);
  const vals = buckets.map(b => sum(stats.filter(s => s.id.startsWith(b)), "visits")), mx = Math.max(1, ...vals);
  const lab = b => isYear ? MOIS_COURT[+b.slice(5) - 1] : String(+b.slice(8));
  const opts = [...years.map(y => `<option value="${y}" ${per === y ? "selected" : ""}>Année ${y}</option>`), ...months.map(m => `<option value="${m}" ${per === m ? "selected" : ""}>${cap(ymLabel(m))}</option>`)].join("");
  const wins = Object.entries(actWinners()).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6);
  const ago = t => { if (!t) return "—"; const d = Math.round((Date.now() - t) / 864e5); return d <= 0 ? "aujourd'hui" : d === 1 ? "hier" : `il y a ${d} j`; };
  return `<div class="section actcons"><div class="row" style="align-items:center"><h3 style="margin:0">📊 Fréquentation</h3>
      <select class="sp" id="act-per">${opts}</select><button class="btn small" data-act="act-reload">↻</button></div>
    <div class="kpis" style="margin-top:10px">
      <div class="kpi"><div class="l">Visites</div><div class="v num">${sum(st, "visits")}</div><div class="d">dont ${sum(st, "members")} de membres connectés</div></div>
      <div class="kpi"><div class="l">Membres venus</div><div class="v num">${all.length}</div><div class="d">au moins une visite connectée</div></div>
      <div class="kpi"><div class="l">Temps passé</div><div class="v num">${fmtDur(sum(st, "seconds"))}</div><div class="d">${all.length ? fmtDur(sum(all, "seconds") / all.length) + " par membre" : "tous visiteurs confondus"}</div></div>
    </div>
    <div class="act-bars" title="Visites ${isYear ? "par mois" : "par jour"}">${buckets.map((b, i) => `<div class="act-bar"><i style="height:${Math.round(100 * vals[i] / mx)}%" title="${vals[i]} visite${vals[i] > 1 ? "s" : ""}"></i><small>${lab(b)}</small></div>`).join("")}</div>
    <h4 style="margin:16px 0 6px">Les membres les plus présents</h4>
    ${rows.length ? `<div class="tablewrap"><table><thead><tr><th>#</th><th>Membre</th><th>Temps</th><th>Visites</th><th>Jours</th><th>Dernière venue</th></tr></thead><tbody>
      ${rows.slice(0, 30).map((r, i) => `<tr><td>${["👑", "🥈", "🥉"][i] || i + 1}</td><td class="name">${r.pid && S.players[r.pid] ? `<a href="#joueur-${r.pid}">${esc(r.name || "?")}</a>` : esc(r.name || "?")}</td><td>${fmtDur(r.seconds)}</td><td>${r.visits}</td><td>${r.days}</td><td>${ago(r.last)}</td></tr>`).join("")}
      </tbody></table></div>` : `<div class="empty">Pas encore de membre connecté sur cette période.</div>`}
    ${hc.length ? `<p class="muted" style="font-size:13px;margin:8px 0 0">🎩 Hors concours : ${hc.map(r => `<b>${esc(r.name || "?")}</b> ${fmtDur(r.seconds)}, ${r.visits} visite${r.visits > 1 ? "s" : ""}, ${r.days} jour${r.days > 1 ? "s" : ""}`).join(" · ")} (compté dans les totaux, pas dans le classement ni pour le 👑)</p>` : ""}
    ${wins.length ? `<h4 style="margin:16px 0 6px">👑 Supporters du mois</h4><div class="pr-board">${wins.map(([ym, w]) => `<div class="pr-row"><span class="rk">👑</span><span>${esc(w.name)} <small class="muted">${esc(cap(ymLabel(ym)))}</small></span><small>${w.days} jours</small><b class="num">${fmtDur(w.seconds)}</b></div>`).join("")}</div>` : ""}
    <p class="muted" style="font-size:12px;margin:10px 0 0">Temps compté quand la page est ouverte et utilisée (sur la page Direct, même sans toucher l'écran), plafonné à 2 h par jour et par personne. Une visite = une nouvelle venue après 30 min d'absence. Le gagnant d'un mois est figé au début du mois suivant, à l'ouverture de cette page.</p></div>`;
}
document.addEventListener("change", ev => { if (ev.target.id === "act-per"){ S.ui.actPer = ev.target.value; render(); } });
document.addEventListener("click", ev => { const t = ev.target.closest("[data-act=act-reload]"); if (t){ S.actData = null; render(); } });
