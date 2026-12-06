/* HBCL · Hall of Fame (lot « halloffame ») : chaque année, le club élit un ancien joueur pour l'éternité.
   - config/hof : {inductees:[{pid, year, legend, votes, at}], vote:{year, open, candidates:[pid], closesAt}}
   - hofVotes/{année}_{uid} : {year, uid, pid, at} (un vote par membre et par élection, modifiable tant que c'est ouvert)
   Rangé dans Effectif > 🏛️ Hall of Fame, à côté des anciens. Les admins ouvrent le vote, le clôturent et intronisent. */
"use strict";

const hofUid = () => AUTH.user && AUTH.user.uid;
let hofLoading = false;
const hofCfg = () => S.hof || {inductees:[], vote:null};
const hofOf = pid => (hofCfg().inductees || []).find(x => x.pid === pid) || null;
let hofVotesSub = null;
function ensureHofVotes(){
  if (hofVotesSub || !feat("halloffame")) return;
  hofVotesSub = Store.sub("hofVotes", null, d => { S.hofVotes = d; safeRender(); }, () => { S.hofVotes = []; });
}
const hofTally = year => { const t = {}; for (const v of (S.hofVotes || [])) if (v.year === year) t[v.pid] = (t[v.pid] || 0) + 1; return t; };
const myHofVote = year => (S.hofVotes || []).find(v => v.year === year && v.uid === hofUid());

/* le parcours d'un joueur au club, d'après les feuilles de match */
function hofCareer(pid){
  const p = pl(pid), evs = (S.allEvents || []).filter(e => e.pid === pid);
  const ms = [...new Set(evs.map(e => e.matchId))].map(id => S.matches[id]).filter(Boolean);
  const years = ms.map(m => +String(m.date || "").slice(0, 4)).filter(Boolean).sort();
  const buts = evs.filter(e => e.kind === "tir" && e.res === "but").length, arrets = evs.filter(e => e.kind === "gb" && e.res === "arret").length;
  const span = years.length ? (years[0] === years[years.length - 1] ? `${years[0]}` : `${years[0]} → ${years[years.length - 1]}`)
    : p.leftSeason ? `jusqu'en ${String(p.leftSeason).replace("-", "–")}` : "";
  return {matchs:ms.length, buts, arrets, span, gk:!!p.gk};
}
const hofStats = c => [c.matchs ? `${c.matchs} match${c.matchs > 1 ? "s" : ""}` : "", c.gk ? (c.arrets ? `${c.arrets} arrêts` : "") : (c.buts ? `${c.buts} buts` : "")].filter(Boolean);

function hofPhoto(p, cls = ""){
  return `<span class="hof-ph ${cls}">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : `<b>${esc(initials(p.name))}</b>`}</span>`;
}

function hofView(){
  ensureHofVotes();
  if (!S.allEvents && !hofLoading && typeof loadSeason === "function"){ hofLoading = true; loadSeason(); }
  const H = hofCfg(), V = H.vote, ind = [...(H.inductees || [])].sort((a, b) => b.year - a.year || b.at - a.at);
  const plaque = x => { const p = pl(x.pid), c = hofCareer(x.pid);
    return `<article class="hof-plaque">
      <div class="hof-year">Promotion ${esc(String(x.year))}</div>
      <a href="#joueur-${esc(x.pid)}">${hofPhoto(p, "gold")}</a>
      <h3><a href="#joueur-${esc(x.pid)}">${esc(p.name)}</a></h3>
      <div class="hof-meta">${[p.poste ? esc(p.poste) : "", c.span ? `Au club ${esc(c.span)}` : ""].filter(Boolean).join(" · ")}</div>
      ${hofStats(c).length ? `<div class="hof-stats">${hofStats(c).map(s => `<span>${s}</span>`).join("")}</div>` : ""}
      ${x.legend ? `<blockquote>« ${esc(x.legend)} »</blockquote>` : ""}
      ${x.votes ? `<div class="hof-votes">🗳️ Élu·e avec ${x.votes} vote${x.votes > 1 ? "s" : ""}</div>` : ""}
    </article>`; };
  // l'élection en cours
  let voteBox = "";
  if (V && V.open){
    const mine = myHofVote(V.year), tally = hofTally(V.year), total = Object.values(tally).reduce((a, b) => a + b, 0);
    const closes = V.closesAt ? new Date(V.closesAt).toLocaleDateString("fr-FR", {day:"numeric", month:"long"}) : "";
    voteBox = `<div class="section hof-vote"><h3>🗳️ Élection ${esc(String(V.year))} : qui entre au Hall of Fame ?</h3>
      <p class="muted" style="margin-top:-4px">Un seul vote par membre, modifiable jusqu'à la clôture${closes ? ` (le ${closes})` : ""}. Les résultats restent secrets jusqu'à la cérémonie. ${total ? `<b>${total} vote${total > 1 ? "s" : ""}</b> déjà.` : "Sois le premier à voter !"}</p>
      <div class="hof-cands">${(V.candidates || []).map(pid => { const p = pl(pid), c = hofCareer(pid), on = mine && mine.pid === pid;
        return `<button class="hof-cand${on ? " on" : ""}" data-act="hof-vote" data-pid="${esc(pid)}" ${canVote() ? "" : "disabled"}>
          ${hofPhoto(p)}<b>${esc(p.name)}</b><small>${[c.span, ...hofStats(c)].filter(Boolean).map(esc).join(" · ") || "Ancien·ne du club"}</small>
          <span class="hof-tick">${on ? "✅ Mon vote" : "Voter"}</span></button>`; }).join("")}</div>
      ${canVote() ? "" : `<p class="muted" style="font-size:13px">Connecte-toi (compte validé) pour voter.</p>`}</div>`;
  }
  return `<div class="hof-hero"><div class="hof-hero-t">🏛️ Hall of Fame</div>
      <p>Chaque saison, le club élit un ancien ou une ancienne pour l'éternité. Une plaque, une légende, et le respect éternel de la buvette.</p></div>
    ${voteBox}
    ${ind.length ? `<div class="hof-wall">${ind.map(plaque).join("")}</div>`
      : `<div class="empty hof-empty">🏛️ Le mur est encore vide… La première élection aura lieu en fin de saison. Qui sera le premier ou la première à y entrer ?</div>`}
    ${isAdmin() ? hofAdmin() : ""}`;
}
const canVote = () => typeof myUid === "function" && !!hofUid() && (typeof verified !== "function" || true);

/* coin des admins : ouvrir le vote, clôturer, introniser */
function hofAdmin(){
  const H = hofCfg(), V = H.vote, anciens = playersArr().filter(p => p.active === false && !hofOf(p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const y = +String(curSeason()).slice(0, 4) || new Date().getFullYear();   // promotion = 1re année de la saison (2026-2027 → 2026)
  if (V && V.open){
    const t = hofTally(V.year), rank = (V.candidates || []).map(pid => [pid, t[pid] || 0]).sort((a, b) => b[1] - a[1]);
    return `<div class="section"><h3>🔒 Admin : élection ${esc(String(V.year))}</h3>
      <table class="hof-tally"><tbody>${rank.map(([pid, n], i) => `<tr><td>${i === 0 && n ? "🥇" : ""}</td><td>${esc(pl(pid).name)}</td><td class="num">${n}</td></tr>`).join("")}</tbody></table>
      <form class="form" id="hof-close"><label class="f">Élu·e<select id="hof-win">${rank.map(([pid, n]) => `<option value="${esc(pid)}">${esc(pl(pid).name)} (${n})</option>`).join("")}</select></label>
        <label class="f">Sa légende (la phrase gravée sur la plaque)<input id="hof-legend" maxlength="160" placeholder="ex. Jamais un 7 m raté, jamais une bière refusée."></label>
        <div class="row"><button class="btn primary" type="submit">🏛️ Clôturer et introniser</button><button class="btn" type="button" data-act="hof-cancel">Annuler le vote</button></div></form></div>`;
  }
  return `<div class="section"><h3>🔒 Admin : Hall of Fame</h3>
    <form class="form" id="hof-open"><p class="muted" style="margin:0">Ouvrir l'élection : coche les anciens en lice (3 à 5, c'est idéal).</p>
      <div class="hof-pick">${anciens.map(p => `<label class="toggle"><input type="checkbox" name="hof-c" value="${esc(p.id)}"> ${esc(p.name)}</label>`).join("") || `<span class="muted">Aucun ancien à proposer pour l'instant.</span>`}</div>
      <div class="fgrid"><label class="f">Promotion<input id="hof-year" type="number" value="${y}" min="2020" max="2100"></label>
        <label class="f">Clôture du vote<input id="hof-closes" type="date"></label></div>
      <div class="row"><button class="btn primary" type="submit" ${anciens.length ? "" : "disabled"}>🗳️ Ouvrir le vote</button></div></form>
    <form class="form" id="hof-direct" style="margin-top:14px"><p class="muted" style="margin:0">Ou introniser directement (sans vote) :</p>
      <div class="fgrid"><label class="f">Ancien·ne<select id="hof-d-pid">${anciens.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select></label>
        <label class="f">Promotion<input id="hof-d-year" type="number" value="${y}" min="2000" max="2100"></label>
        <label class="f" style="grid-column:1/-1">Sa légende<input id="hof-d-legend" maxlength="160" placeholder="La phrase gravée sur la plaque"></label></div>
      <div class="row"><button class="btn" type="submit" ${anciens.length ? "" : "disabled"}>🏛️ Introniser</button></div></form>
    ${(H.inductees || []).length ? `<p class="muted" style="font-size:13px;margin-top:12px">Retirer une plaque : ${(H.inductees || []).map(x => `<button class="btn small" data-act="hof-remove" data-pid="${esc(x.pid)}">✕ ${esc(pl(x.pid).name)} (${esc(String(x.year))})</button>`).join(" ")}</p>` : ""}</div>`;
}

async function hofSave(d){ const h = {...hofCfg(), ...d}; delete h.id; await Store.put("config", "hof", h); }
async function hofAct(act, t){
  const H = hofCfg();
  if (act === "hof-vote"){
    const V = H.vote; if (!V || !V.open || !hofUid()) return;
    try { await Store.put("hofVotes", `${V.year}_${hofUid()}`, {year:V.year, uid:hofUid(), pid:t.dataset.pid, at:Date.now()}); toast(`🗳️ Vote enregistré pour ${pl(t.dataset.pid).name}`); }
    catch(e){ toast("Le vote n'est pas encore ouvert sur ce site, reviens bientôt !"); }
  }
  if (act === "hof-cancel"){ if (!confirmTwice(t, "Annuler l'élection ? Les votes seront ignorés.")) return; await hofSave({vote:null}); toast("Élection annulée"); }
  if (act === "hof-remove"){ if (!confirmTwice(t, "Retirer cette plaque ?")) return; await hofSave({inductees:(H.inductees || []).filter(x => x.pid !== t.dataset.pid)}); toast("Plaque retirée"); }
}
const confirmTwice = (t, msg) => { if (t.dataset.sure) return true; t.dataset.sure = "1"; t.textContent = "Sûr ? Re-clique"; toast(msg); return false; };
async function hofSubmit(id){
  const H = hofCfg();
  if (id === "hof-open"){
    const c = [...document.querySelectorAll('input[name="hof-c"]:checked')].map(i => i.value);
    if (c.length < 2){ toast("Coche au moins deux anciens"); return; }
    const d = $("#hof-closes").value;
    await hofSave({vote:{year:+$("#hof-year").value, open:true, candidates:c, closesAt:d ? new Date(d + "T23:59").getTime() : null, at:Date.now()}});
    toast("🗳️ Vote ouvert !");
  }
  if (id === "hof-close"){
    const V = H.vote, pid = $("#hof-win").value, n = hofTally(V.year)[pid] || 0;
    await hofSave({vote:null, inductees:[...(H.inductees || []), {pid, year:V.year, legend:$("#hof-legend").value.trim(), votes:n, at:Date.now()}]});
    toast(`🏛️ ${pl(pid).name} entre au Hall of Fame !`);
  }
  if (id === "hof-direct"){
    const pid = $("#hof-d-pid").value; if (!pid) return;
    await hofSave({inductees:[...(H.inductees || []), {pid, year:+$("#hof-d-year").value, legend:$("#hof-d-legend").value.trim(), votes:0, at:Date.now()}]});
    toast(`🏛️ ${pl(pid).name} entre au Hall of Fame !`);
  }
}

/* sur la fiche joueur : bandeau doré */
const hofBand = pid => { const x = feat("halloffame") && hofOf(pid); return x ? `<div class="hofband">🏛️ <b>Hall of Fame</b> · promotion ${esc(String(x.year))}${x.legend ? ` · « ${esc(x.legend)} »` : ""}</div>` : ""; };
