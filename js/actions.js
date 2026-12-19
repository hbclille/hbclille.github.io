/* HBCL · Clics, formulaires et saisies : toutes les actions de l'utilisateur */
"use strict";
async function derbyShot(mid, pid, res){
  const m = S.matches[S.route.id], A = S.matches[mid], B = twinOf(A); if (!m || !A || !B) return;
  const c = clockOf(m), base = {half:c.half || 1, min:curMin(m), sec:Math.floor(elapsed(m)), at:Date.now()};
  const id1 = uid("e"), id2 = uid("e"), gk = gkOnOf(B);
  const e1 = {matchId:A.id, kind:"tir", res, pid, ...base, link:id2};
  const e2 = {matchId:B.id, kind:"gb", res:res === "but" && pl(pid).sex === "F" ? "butF" : res, pid:gk, ...base, link:id1, mirror:true};
  if (S.ui.seven){ e1.seven = e2.seven = true; }
  try { await Store.put("events", id1, e1); await Store.put("events", id2, e2); } catch(e){ return; }
  toast(`${esc(RES_LABEL[res])} · ${esc(pl(pid).name)}${e1.seven ? " (7 m)" : ""} · ${base.min}'`, id1 + "," + id2);
  saveAllScores();
}
async function addEvent(kind, res, pid, mid){
  const m = S.matches[S.route.id]; if (!m) return;
  const c = clockOf(m); const el = elapsed(m);
  const id = uid("e");
  const ev = {matchId:mid || m.id, kind, res, pid:pid || null, half:c.half || 1, min:curMin(m), sec:Math.floor(el), at:Date.now()};
  if (kind === "tir" && S.ui.seven) ev.seven = true;
  if (kind === "gb" && S.ui.gk7){ ev.seven = true; S.ui.gk7 = false; }
  try { await Store.put("events", id, ev); } catch(e){ return; }
  const who = pid ? pl(pid).name : "";
  const lab = kind === "tir" ? RES_LABEL[res] : kind === "gb" ? GB_LABEL[res] : kind === "tm" ? "Temps mort " + tmoSideName(m, res) : SANC_LABEL[res];
  toast(`${esc(lab)}${who && kind !== "gb" ? " · " + esc(who) : ""}${ev.seven ? " (7 m)" : ""} · ${ev.min}'`, id);
  saveAllScores();
}
const scoreTimers = {};
function saveAllScores(){ saveScore(S.route.id); const tw = twinOf(S.matches[S.route.id]); if (tw) saveScore(tw.id); }
function saveScore(mid){
  clearTimeout(scoreTimers[mid]);
  scoreTimers[mid] = setTimeout(async () => {
    const m = S.matches[mid]; if (!m || (S.evMatch !== mid && S.evTwin !== mid)) return;
    const sc = scoreOf(m, evsOf(mid));
    if (m.score && m.score.us === sc.us && m.score.them === sc.them) return;
    try { await Store.put("matches", mid, {...strip(m), score:sc}); } catch(e){}
  }, 1500);
}
const strip = m => { const o = {...m}; delete o.id; return o; };
async function patchMatch(m, patch, twinExtra){
  try { await Store.put("matches", m.id, {...strip(m), ...patch}); } catch(e){}
  // derby : l'horloge, le statut, les temps morts et l'écran du stream suivent sur la fiche jumelle
  const tw = twinOf(m); if (!tw) return;
  const p2 = {...(twinExtra || {})};
  for (const k of ["clock", "status", "tmo", "scene", "endedAt"]) if (k in patch) p2[k] = k === "tmo" && patch.tmo ? {...patch.tmo, side:patch.tmo.side === "us" ? "them" : "us"} : patch[k];
  if (Object.keys(p2).length) try { await Store.put("matches", tw.id, {...strip(tw), ...p2}); } catch(e){}
}

document.addEventListener("click", async ev => {
  if (ev.target.closest("#markLogo")){ ev.preventDefault(); egg(); return; }
  const t = ev.target.closest("[data-act]"); if (!t) return;
  const act = t.dataset.act;
  if (act === "close-sheet" && ev.target.closest("[data-stop]") && t.classList.contains("scrim")) return;
  if (act === "card-close" && ev.target.closest("[data-stop]") && t.classList.contains("scrim")) return;
  const m = S.route.id ? S.matches[S.route.id] : null;
  switch (act){
    case "tab": S.ui.tab = t.dataset.tab; S.ui.confirm = null; render(); break;
    case "ttl": toast(t.dataset.why); break;
    case "adm-tab": S.ui.admTab = t.dataset.tab; S.ui.confirm = null; try { localStorage.setItem("hbcl-admtab", t.dataset.tab); } catch(e){} render(); window.scrollTo({top:0}); break;
    case "share-result": if (feat("statsvisu")){ S.ui.shareSheet = t.dataset.id; renderLayer(); break; } /* falls through */
    case "share-pick": if (act === "share-pick"){ const m = S.matches[t.dataset.id]; if (!m) break; t.disabled = true; t.querySelector("small").textContent = "Préparation de l'image…";
      try { await shareResult(m, S.evMatch === m.id ? S.events : (eventsByMatch()[m.id] || []), t.dataset.w); } finally { S.ui.shareSheet = null; renderLayer(); } break; }
    { const m = S.matches[t.dataset.id]; if (!m) break; t.disabled = true; t.textContent = "Préparation…";
      try { await shareResult(m, S.evMatch === m.id ? S.events : (eventsByMatch()[m.id] || [])); } finally { t.disabled = false; t.textContent = "📸 Partager le résultat"; } break; }
    case "share-next": { const m = S.matches[t.dataset.id]; if (!m) break; t.disabled = true; t.textContent = "Préparation…"; try { await shareNext(m); } finally { t.disabled = false; t.textContent = "📣 Partager l'annonce"; } break; }
    case "share-player": { t.disabled = true; t.textContent = "Préparation…"; try { await sharePlayer(t.dataset.id); } finally { t.disabled = false; t.textContent = "📸 Partager mes stats"; } break; }
    case "vote": await castVote(t.dataset.id, t.dataset.pid); break;
    case "ics": S.ui.calSheet = t.dataset.id; renderLayer(); break;
    case "ics-file": { ev.preventDefault(); const m = S.matches[t.dataset.id]; S.ui.calSheet = null; renderLayer(); if (m) downloadIcs(m); break; }
    case "cal-done": S.ui.calSheet = null; setTimeout(renderLayer, 0); return;
    /* gamification : cartes et rétro du mois */
    case "card-open": cardHost().innerHTML = cardModal(t.dataset.id, t.dataset.k, t.dataset.n != null ? +t.dataset.n : null);
      if (t.dataset.n == null && AUTH.pid === t.dataset.id){ markCardSeen(t.dataset.id, t.dataset.k); const em = t.querySelector(".hc-new"); if (em) em.remove(); } break;
    case "card-preview": S.ui.cardPreview = S.ui.cardPreview === t.dataset.id ? null : t.dataset.id; S.ui.framePreview = null; render(); break;
    case "frame-preview": { const f = S.ui.framePreview; S.ui.framePreview = f && f.pid === t.dataset.id && f.lvl === t.dataset.lvl ? null : {pid:t.dataset.id, lvl:t.dataset.lvl}; render(); break; }
    case "card-close": cardHost().innerHTML = ""; break;
    case "card-locked": { const L = ["🔒 Carte secrète. Personne ne sait comment l'obtenir…", "🔒 Mystère… Certains disent qu'elle se mérite sur le terrain. D'autres, non.", "🔒 Cette carte se cache. Continue de jouer, elle finira peut-être par se montrer.", "🔒 ??? Même Jules ne vend pas la mèche."];
      toast(L[Math.floor(Math.random() * L.length)]); break; }
    case "recap-open": openRecap(t.dataset.ym || prevYm()); break;
    case "story-close": S.ui.story = null; drawStory(); break;
    case "story-next": storyGo(1); break;
    case "story-prev": storyGo(-1); break;
    case "open-sheet": S.ui.sheet = {pid:t.dataset.id, mid:t.dataset.mid || null}; S.ui.seven = false; renderLayer(); break;
    case "close-sheet": S.ui.sheet = null; S.ui.calSheet = null; S.ui.shareSheet = null; renderLayer(); break;
    case "shot": { const {pid, mid} = S.ui.sheet; S.ui.sheet = null; renderLayer();
      if (mid && twinOf(S.matches[mid])) await derbyShot(mid, pid, t.dataset.res); else await addEvent("tir", t.dataset.res, pid); break; }
    case "sanc": { const {pid, mid} = S.ui.sheet; S.ui.sheet = null; renderLayer(); let res = t.dataset.res;
      // 2e avertissement pour le même joueur → 2 minutes
      if (res === "jaune" && evsOf(mid || S.route.id).some(e => e.kind === "sanc" && e.res === "jaune" && e.pid === pid)){ res = "deux"; toast(`2e avertissement pour ${pl(pid).name} : 2 minutes`); }
      await addEvent("sanc", res, pid, mid); break; }
    case "gb": { const g = matchGks(m); const on = (m.gkOn && g.includes(m.gkOn)) ? m.gkOn : (g[0] || null); await addEvent("gb", t.dataset.res, on); break; }
    case "gk-on": { const mm = t.dataset.mid ? S.matches[t.dataset.mid] : m; const cur = gkOnOf(mm);
      if (t.dataset.id === cur){ S.ui.sheet = {pid:t.dataset.id, mid:t.dataset.mid || null}; S.ui.seven = false; renderLayer(); }
      else await patchMatch(mm, {gkOn:t.dataset.id});
      break; }
    case "undo": { const id = toastState && toastState.undo; toastState = null; renderLayer(); if (id){ try { for (const x of String(id).split(",")) await Store.del("events", x); toast("Action annulée"); saveAllScores(); } catch(e){} } break; }
    case "del-ev": {
      const key = "ev-" + t.dataset.id;
      if (S.ui.confirm !== key){ S.ui.confirm = key; render(); break; }
      S.ui.confirm = null; try { const e0 = [...S.events, ...(S.events2 || [])].find(e => e.id === t.dataset.id);
        await Store.del("events", t.dataset.id); if (e0 && e0.link) await Store.del("events", e0.link); saveAllScores(); } catch(e){} break; }
    case "clock-toggle": { const c = {...clockOf(m)};
      if (c.running){ c.base = elapsed(m); c.running = false; c.startedAt = null; } else { c.running = true; c.startedAt = Date.now(); }
      await patchMatch(m, {clock:c, status:"live"}); break; }
    case "clock-adj": { const c = {...clockOf(m)}; const H = (m.halfLen || 30) * 60;
      c.base = Math.max(0, Math.min(H, (c.base || 0) + (+t.dataset.d)));
      if (c.running && c.startedAt){ const tot = elapsed(m) + (+t.dataset.d); c.base = Math.max(0, Math.min(H, tot)); c.startedAt = Date.now(); }
      await patchMatch(m, {clock:c}); break; }
    case "half": await patchMatch(m, {clock:{half:+t.dataset.h, base:+t.dataset.h === 1 ? (m.halfLen || 30) * 60 : 0, running:false, startedAt:null}}); break;
    case "finish": { const c = {...clockOf(m)}; if (c.running){ c.base = elapsed(m); c.running = false; c.startedAt = null; }
      const tw = twinOf(m);
      await patchMatch(m, {status:"done", clock:c, tmo:null, score:scoreOf(m, S.events), summary:buildSummary(m, S.events), endedAt:Date.now()}, tw && S.evTwin === tw.id ? {score:scoreOf(tw, S.events2 || []), summary:buildSummary(tw, S.events2 || [])} : null); location.hash = "#stats-" + m.id; break; }
    case "reopen": await patchMatch(m, {status:"live"}); break;
    case "tmo": { const side = t.dataset.side; await addEvent("tm", side, null);
      { const tw = twinOf(m); if (tw){ const c0 = clockOf(m); try { await Store.put("events", uid("e"), {matchId:tw.id, kind:"tm", res:side === "us" ? "them" : "us", pid:null, half:c0.half || 1, min:curMin(m), sec:Math.floor(elapsed(m)), at:Date.now(), mirror:true}); } catch(e){} } }
      const c = {...clockOf(m)}; if (c.running){ c.base = elapsed(m); c.running = false; c.startedAt = null; }
      await patchMatch(S.matches[m.id], {clock:c, tmo:{side, at:Date.now()}}); break; }
    case "tmo-end": { const c = {...clockOf(m)}; if (!c.running){ c.running = true; c.startedAt = Date.now(); }
      await patchMatch(m, {clock:c, tmo:null, status:"live"}); break; }
    case "lineup-all": S.ui.draft.lineup = lineupPool(S.ui.draft).filter(p => p.active !== false).map(p => p.id); S.ui.draft.gks = S.ui.draft.lineup.filter(id => pl(id).gk); render(); break;
    case "lineup-none": S.ui.draft.lineup = []; S.ui.draft.gks = []; render(); break;
    case "gk-toggle": { const d = S.ui.draft; d.gks = d.gks || []; const id = t.dataset.id; d.gks = d.gks.includes(id) ? d.gks.filter(x => x !== id) : [...d.gks, id]; render(); break; }
    case "del-match": {
      if (S.ui.confirm !== "del-match"){ S.ui.confirm = "del-match"; render(); break; }
      S.ui.confirm = null; await deleteMatch(S.route.id); location.hash = "#accueil";
      break; }
    case "del-card": {
      const key = "del-" + t.dataset.id;
      if (S.ui.confirm !== key){ S.ui.confirm = key; render(); break; }
      S.ui.confirm = null; await deleteMatch(t.dataset.id); render();
      break; }
    case "toggle-sex": case "toggle-gk": case "toggle-active": {
      const p = {...S.players[t.dataset.id]}; delete p.id;
      if (act === "toggle-sex") p.sex = ({H:"F", F:"X", X:"H"})[p.sex || "H"] || "H";
      if (act === "toggle-gk") p.gk = !p.gk;
      if (act === "toggle-active"){ p.active = p.active === false;
        if (p.active === false){ p.leftAt = Date.now(); p.leftSeason = curSeason(); } else { delete p.leftAt; delete p.leftSeason; } }
      try { await Store.put("players", t.dataset.id, p); if (act === "toggle-active") toast(feat("anciens") ? (p.active === false ? `🪦 ${esc(p.name)} rejoint les anciens` : `↩️ ${esc(p.name)} revient au club !`)
        : p.active === false ? `${esc(p.name)} archivé·e${S.ui.showArch ? "" : " (masqué·e)"}` : `${esc(p.name)} réactivé·e`); } catch(e){} break; }
    case "sort": { const k = t.dataset.k; S.ui.sort = {k, d:S.ui.sort.k === k ? -S.ui.sort.d : (k === "name" ? 1 : -1)}; render(); break; }
    case "season-refresh": S.allEvents = null; render(); loadSeason(); break;
    case "csv": exportCsv(); break;
    case "logout": await Store.fb.au.signOut(Store.fb.auth); location.hash = "#accueil"; toast("Déconnecté"); break;
    case "login-mode": S.ui.loginMode = t.dataset.mode; render(); break;
    case "forgot": await forgotPwd(); break;
    case "forgot-me": try { await Store.fb.au.sendPasswordResetEmail(Store.fb.auth, AUTH.user.email); toast("E-mail envoyé pour choisir un nouveau mot de passe"); } catch(e){ toast(authMsg(e)); } break;
    case "resend-verif": try { await Store.fb.au.sendEmailVerification(Store.fb.auth.currentUser); trackSignup(Store.fb.auth.currentUser, {resent:Store.fb.fs.increment(1), lastResend:Date.now()}); toast("E-mail de validation renvoyé"); } catch(e){ toast(authMsg(e)); } break;
    case "recheck": await recheck(); break;
    case "del-editor": {
      const key = "ed-" + t.dataset.id;
      if (S.ui.confirm !== key){ S.ui.confirm = key; render(); break; }
      S.ui.confirm = null; try { await Store.fb.fs.deleteDoc(Store.fb.fs.doc(Store.fb.db, "editors", t.dataset.id)); toast("Accès retiré"); } catch(e){ handleWriteError(e); } break; }
    case "invite-again": try { await Store.fb.au.sendPasswordResetEmail(Store.fb.auth, t.dataset.id); toast("E-mail renvoyé à " + t.dataset.id); } catch(e){ toast(authMsg(e)); } break;
    case "scene": await patchMatch(S.matches[t.dataset.mid] || m, {scene:t.dataset.scene}); toast("Écran du stream : " + (SCENES.find(x => x[0] === t.dataset.scene) || [,""])[1]); break;
    case "kit-edit": S.ui.kitEdit = true; render(); break;
    case "kit-cancel": S.ui.kitEdit = false; render(); break;
    case "kit-show": S.ui.showKey = !S.ui.showKey; render(); break;
    case "copy": { const v = t.dataset.v; try { await navigator.clipboard.writeText(v); toast("Copié"); } catch(e){ prompt("Copie :", v); } break; }
    case "vid-del": { const m = S.matches[S.route.id], videos = (m.videos || []).filter((_, i) => i !== +t.dataset.i);
      try { await Store.put("matches", m.id, {...strip(m), videos}); toast("Vidéo retirée"); } catch(e){} break; }
    case "goto-videos": ev.preventDefault(); document.getElementById("videos")?.scrollIntoView({behavior:"smooth"}); break;
    case "ev-new": S.ui.evEdit = "new"; render(); break;
    case "ev-edit": S.ui.evEdit = t.dataset.id; render(); window.scrollTo({top:0, behavior:"smooth"}); break;
    case "ev-cancel": S.ui.evEdit = null; render(); break;
    case "ev-del": { const id = t.dataset.id; if (S.ui.confirm !== "ev-" + id){ S.ui.confirm = "ev-" + id; render(); break; } S.ui.confirm = null;
      try { await saveEvents(clubEvents().filter(e => e.id !== id)); S.ui.evEdit = null; toast("Événement supprimé"); render(); } catch(e){} break; }
    case "ev-goto": { ev.preventDefault(); const el = document.getElementById("ev-" + t.dataset.id); if (el){ el.scrollIntoView({behavior:"smooth", block:"center"}); el.classList.add("flashsel"); setTimeout(() => el.classList.remove("flashsel"), 1500); } break; }
    case "cal-scroll": { const el = $("#calstrip"); S.ui.calUser = true; if (el) el.scrollBy({left:+t.dataset.d * el.clientWidth * .9, behavior:"smooth"}); break; }
    case "cal-today": S.ui.calScroll = null; calPlace(true); break;
    case "chat-toggle": { S.ui.chatOff = !S.ui.chatOff; const b = t.closest(".tvblock"); if (b) b.classList.toggle("chat-off", !!S.ui.chatOff); break; }
    case "media-ok": setMedia(true); render(); toast("Vidéos activées"); break;
    case "media-no": setMedia(false); toast("Accord retiré"); setTimeout(() => location.reload(), 600); break;
    case "legal-go": { ev.preventDefault(); const id = "lg-" + (t.dataset.sec === "privacy" ? "privacy" : t.dataset.sec === "cookies" ? "cookies" : "mentions");
      if (location.hash !== "#legal") location.hash = "#legal"; setTimeout(() => document.getElementById(id)?.scrollIntoView({behavior:"smooth"}), 120); break; }
    case "copy-prod": { t.disabled = true; t.textContent = "Copie en cours…"; await copyFromProd(); t.disabled = false; t.textContent = "Recopier les données du vrai site"; break; }
    case "acct-del": { if (S.ui.confirm !== "acct-del"){ S.ui.confirm = "acct-del"; render(); break; } S.ui.confirm = null;
      const FB = Store.fb, u = FB && FB.auth.currentUser; if (!u) break; const em = u.email;
      try { await u.delete();
        try { fetch(NOTIFY_URL, {method:"POST", headers:{"Content-Type":"application/json", Accept:"application/json"}, body:JSON.stringify({_subject:"Compte supprimé – HBCL Stats", _template:"table", Compte:em, Action:"La personne a supprimé son compte. Pense à retirer sa demande / son lien dans Admin, et sa fiche si elle le demande."})}); } catch(e){}
        toast("Ton compte est supprimé"); location.hash = "#accueil";
      } catch(e){ toast(e && e.code === "auth/requires-recent-login" ? "Par sécurité, déconnecte-toi puis reconnecte-toi, et recommence." : "Suppression impossible pour le moment"); }
      break; }
    case "idea-open": S.ui.idea = "open"; renderIdea(); break;
    case "idea-news": S.ui.idea = "news"; renderIdea(); break;
    case "idea-close": S.ui.idea = null; renderIdea(); break;
    /* compte bloqué (e-mail pas validé) : Firebase ne laisse pas un admin renvoyer l'e-mail de validation d'un autre compte ;
       le lien « choisir un mot de passe » marche pour tous, et l'utiliser valide aussi l'e-mail */
    case "stuck-resend": try {
        await Store.fb.au.sendPasswordResetEmail(Store.fb.auth, t.dataset.id);
        S.ui.stuckSent = {...(S.ui.stuckSent || {}), [t.dataset.id]:Date.now()}; render();
        toast("Lien envoyé à " + t.dataset.id + " : qu'il regarde aussi ses spams");
      } catch(e){ toast(authMsg(e)); } break;
    case "stuck-del": { const {fs, db} = Store.fb || {}; if (fs) try { await fs.deleteDoc(fs.doc(db, "signups", t.dataset.id)); toast("Retiré de la liste"); } catch(e){ toast("Impossible"); } break; }
    case "idea-st": { const {fs, db} = Store.fb || {}; if (fs) try { await fs.updateDoc(fs.doc(db, "ideas", t.dataset.id), {status:t.dataset.st}); } catch(e){ toast("Modification impossible"); } break; }
    case "idea-del": { const id = t.dataset.id; if (S.ui.confirm !== "id-" + id){ S.ui.confirm = "id-" + id; render(); break; } S.ui.confirm = null;
      const {fs, db} = Store.fb || {}; if (fs) try { await fs.deleteDoc(fs.doc(db, "ideas", id)); toast("Idée supprimée"); } catch(e){ toast("Suppression impossible"); } break; }
    case "tag-pick": tagPick(t); break;
    case "tag-auto": { const ta = $("#db-text"), r = autoTag(ta.value, S.matches[S.route.id]); ta.value = r.txt; toast(r.n ? `✨ ${r.n} tag${r.n > 1 ? "s" : ""} ajouté${r.n > 1 ? "s" : ""}, vérifie avant d'enregistrer` : "Aucun joueur du match trouvé dans le texte"); break; }
    case "debrief-edit": S.ui.editDebrief = S.route.id; render(); break;
    case "debrief-cancel": S.ui.editDebrief = null; render(); break;
    case "debrief-del": { if (S.ui.confirm !== "dbdel"){ S.ui.confirm = "dbdel"; render(); break; } S.ui.confirm = null;
      const m = S.matches[S.route.id], d = strip(m); delete d.debrief; delete d.debriefBy; delete d.debriefAt;
      try { await Store.put("matches", m.id, d); S.ui.editDebrief = null; toast("Débrief supprimé"); render(); } catch(e){} break; }
    case "roster-team": S.ui.rosterTeam = t.dataset.v; render(); break;
    case "roster-tab": S.ui.rosterTab = t.dataset.v; render(); break;
    case "hof-vote": case "hof-cancel": case "hof-remove": await hofAct(act, t); break;
    case "compo-conv": { const m = S.matches[S.route.id], lineup = [...new Set([...(m.lineup || []), t.dataset.id])];
      try { await Store.put("matches", m.id, {...strip(m), lineup, gks:lineup.filter(x => pl(x).gk)}); toast(esc(pl(t.dataset.id).name) + " convoqué·e"); } catch(e){} break; }
    case "compo-rm": { const m = S.matches[S.route.id], c = compoOf(m); c[t.dataset.slot] = c[t.dataset.slot].filter(x => x !== t.dataset.id); await saveCompo(m, c); break; }
    case "compo-reset": { const m = S.matches[S.route.id]; try { const d = strip(m); delete d.compo; await Store.put("matches", m.id, d); toast("Compo refaite d'après les postes"); } catch(e){} break; }
    case "req-ok": {
      const box = t.closest(".req"), em = t.dataset.id, pid = box.querySelector("[data-reqpid]").value, role = box.querySelector("[data-reqrole]").value;
      const r = AUTH.requests.find(x => x.id === em) || {};
      if (role === "player" && !pid){ toast("Choisis sa fiche joueur avant de valider."); break; }
      try {
        let lp = pid;
        if (pid === "__new"){ lp = uid("p"); await Store.put("players", lp, {name:(r.name || em.split("@")[0]).trim(), sex:["F", "X"].includes(r.sex) ? r.sex : "H", team:r.team || "", poste:r.poste || "", gk:r.poste === "Gardien", active:true}); }
        else if (pid && (r.team || r.poste)){ const ex = S.players[pid]; if (ex){ const up = {...strip(ex)}; if (r.team && !teamIdByName(ex.team)) up.team = r.team; if (r.poste && !ex.poste) up.poste = r.poste; await Store.put("players", pid, up); } }
        if (lp) await setLink(em, lp, r.name); await setRole(em, role, r.name);
        await Store.fb.fs.deleteDoc(Store.fb.fs.doc(Store.fb.db, "requests", em)); toast("Compte validé : " + esc(r.name || em)); } catch(e){ handleWriteError(e); } break; }
    case "req-no": {
      const key = "rq-" + t.dataset.id; if (S.ui.confirm !== key){ S.ui.confirm = key; render(); break; }
      S.ui.confirm = null; try { await Store.fb.fs.deleteDoc(Store.fb.fs.doc(Store.fb.db, "requests", t.dataset.id)); toast("Demande refusée"); } catch(e){ handleWriteError(e); } break; }
    case "toggle-editor": { const em = t.dataset.id, on = !AUTH.editors.some(e => e.id === em), l = AUTH.links.find(x => x.id === em);
      try { await setEditor(em, on, l && l.name); toast(on ? "Saisie des matchs autorisée" : "Saisie retirée (reste joueur)"); } catch(e){ handleWriteError(e); } break; }
    case "del-account": {
      const key = "ed-" + t.dataset.id; if (S.ui.confirm !== key){ S.ui.confirm = key; render(); break; }
      S.ui.confirm = null; try { if (isSuper()) await setRole(t.dataset.id, "player"); await setEditor(t.dataset.id, false); await setLink(t.dataset.id, ""); toast("Accès retiré"); } catch(e){ handleWriteError(e); } break; }
    case "nav-back": { const prev = NAV.stack.length ? NAV.stack.pop() : parentHash(); NAV.back = true; location.hash = prev; break; }
    case "del-photo": {
      const key = "ph-" + t.dataset.id;
      if (S.ui.confirm !== key){ S.ui.confirm = key; render(); break; }
      S.ui.confirm = null; const pp = strip(S.players[t.dataset.id]); delete pp.photo;
      try { await Store.put("players", t.dataset.id, pp, {self:PUB && isSelf(t.dataset.id)}); toast("Photo retirée"); } catch(e){} break; }
    case "edit-player": S.ui.editP = S.ui.editP ? null : S.route.id; render(); break;
  }
});
document.addEventListener("change", async ev => {
  const t = ev.target;
  if (t.id === "seven"){ S.ui.seven = t.checked; return; }
  if ((t.id === "f-derby" || t.id === "f-team") && S.ui.draft){ const d = S.ui.draft; d.team = $("#f-team").value; d.derby = !!$("#f-derby").checked && !!d.team;
    if (d.derby) d.opponent = teamName(otherTeam(d.team), d.season); else if (t.id === "f-derby") d.opponent = "";
    render(); return; }
  if (t.id === "gk7"){ S.ui.gk7 = t.checked; render(); return; }
  if (t.id === "season-team"){ S.ui.seasonTeam = t.value; render(); return; }
  if (t.dataset.teamfor){ const id = t.dataset.teamfor, pp = {...strip(S.players[id]), team:t.value};
    try { await Store.put("players", id, pp); toast(`${esc(pp.name)} : ${t.value ? esc(teamName(t.value, curSeason())) : "équipe à définir"}`); } catch(e){} return; }
  if (t.dataset.poste){ const id = t.dataset.poste, pp = {...strip(S.players[id]), poste:t.value}; if (t.value === "Gardien") pp.gk = true;
    try { await Store.put("players", id, pp); toast(`${esc(pp.name)} : ${t.value || "poste retiré"}`); } catch(e){} return; }
  if (t.id === "p-poste" && t.value === "Gardien"){ $("#p-gk").value = "1"; return; }
  if (t.dataset.photo && t.files && t.files[0]){ savePhoto(t.dataset.photo, t.files[0]); t.value = ""; return; }
  if (t.dataset.gkadd && t.value){ const m = S.matches[S.route.id], id = t.value;
    await patchMatch(m, {gks:[...new Set([...matchGks(m), id])], gkOn:id}); toast(esc(pl(id).name) + " dans les buts"); return; }
  if (t.dataset.placeid && t.value){ const m = S.matches[S.route.id], c = compoOf(m), id = t.dataset.placeid;
    for (const k in c) c[k] = c[k].filter(x => x !== id); c[t.value].push(id); await saveCompo(m, c); toast(esc(pl(id).name) + " convoqué·e · " + t.value); return; }
  if (t.dataset.compoadd && t.value){ const m = S.matches[S.route.id], c = compoOf(m), id = t.value;
    for (const k in c) c[k] = c[k].filter(x => x !== id);   // un joueur n'occupe qu'un seul poste
    c[t.dataset.compoadd].push(id);
    const lineup = (m.lineup || []).includes(id) ? m.lineup : [...(m.lineup || []), id];   // placing someone convokes him
    await saveCompo({...m, lineup, gks:lineup.filter(x => pl(x).gk)}, c); return; }
  if (t.dataset.acctfor){ const pid = t.dataset.acctfor, em = t.value, cur = (AUTH.links || []).find(l => l.pid === pid);
    try {
      if (!em){ if (cur) await setLink(cur.id, ""); if (cur && AUTH.user && cur.id === (AUTH.user.email || "").toLowerCase()) AUTH.pid = null; toast("Fiche de " + esc(pl(pid).name) + " déliée"); return; }
      if (cur && cur.id !== em) await setLink(cur.id, "");
      const req = (AUTH.requests || []).find(r => r.id === em);
      await setLink(em, pid, (req && req.name) || pl(pid).name);
      if (AUTH.user && em === (AUTH.user.email || "").toLowerCase()) AUTH.pid = pid;
      if (req) await Store.fb.fs.deleteDoc(Store.fb.fs.doc(Store.fb.db, "requests", em));
      toast(`${esc(pl(pid).name)} ↔ ${esc(em)}${req ? " · demande validée (Utilisateur)" : ""}`);
    } catch(e2){ handleWriteError(e2); } return; }
  if (t.dataset.rolefor){ const em = t.dataset.rolefor, l = AUTH.links.find(x => x.id === em);
    try { await setRole(em, t.value, l && l.name); toast(em + " : " + roleLabel(t.value)); } catch(e2){ handleWriteError(e2); } return; }
  if (t.dataset.linkfor && AUTH.user && t.dataset.linkfor === (AUTH.user.email || "").toLowerCase()){ AUTH.pid = t.value || null; }
  if (t.dataset.linkfor){ const em = t.dataset.linkfor, e = AUTH.editors.find(x => x.id === em);
    try { await setLink(em, t.value, e && e.name); toast(t.value ? "Compte relié à la fiche de " + esc(pl(t.value).name) : "Compte délié"); } catch(e2){ handleWriteError(e2); } return; }
  if (t.id === "roster-team"){ S.ui.rosterTeam = t.value; render(); return; }
  if (t.id === "all-players"){ S.ui.allPlayers = t.checked; render(); return; }
  if (t.id === "f-place" && S.ui.draft){ S.ui.draft.place = t.value; safeRender(); return; }
  if (t.id === "f-team" && S.ui.draft){ S.ui.draft.team = t.value; render(); return; }
  if (t.id === "show-arch"){ S.ui.showArch = t.checked; render(); return; }
  if (t.id === "season-sel"){ S.ui.season = t.value; render(); return; }
  if (t.id === "tn-season"){ S.ui.tnSeason = t.value; render(); return; }
  if (t.id === "f-season" && S.ui.draft){ S.ui.draft.season = t.value; render(); return; }
  if (t.dataset.lineup && S.ui.draft){ const d = S.ui.draft, id = t.dataset.lineup; d.gks = d.gks || [];
    if (t.checked){ if (!d.lineup.includes(id)) d.lineup.push(id); if (pl(id).gk && !d.gks.includes(id)) d.gks.push(id); }
    else { d.lineup = d.lineup.filter(x => x !== id); d.gks = d.gks.filter(x => x !== id); }
    render(); return; }
  if (t.dataset.k && S.ui.draft){ S.ui.draft[t.dataset.k] = t.type === "checkbox" ? t.checked : t.type === "number" ? +t.value : t.value;
    if (t.id === "f-date" && seasonFromDate(t.value)){ S.ui.draft.season = seasonFromDate(t.value); const fs = document.getElementById("f-season"); if (fs){ if (![...fs.options].some(o => o.value === S.ui.draft.season)) fs.add(new Option(S.ui.draft.season.replace("-", "–"), S.ui.draft.season)); fs.value = S.ui.draft.season; } } }
});
document.addEventListener("input", ev => { const t = ev.target; if (t.id === "db-text" && typeof tagSuggest === "function" && feat("tags")) tagSuggest(t); if (t.dataset.k && S.ui.draft && t.type !== "checkbox") S.ui.draft[t.dataset.k] = t.type === "number" ? +t.value : t.value; });
document.addEventListener("submit", async ev => {
  ev.preventDefault();
  if (ev.target.dataset.form === "prono"){ await savePronoForm(ev.target); return; }
  if (/^hof-/.test(ev.target.id || "")){ try { await hofSubmit(ev.target.id); } catch(e){ toast("Enregistrement impossible"); } return; }
  if (ev.target.id === "mform"){
    const d = S.ui.draft; if (!d.opponent.trim()){ toast("Indique le nom de l'adversaire."); return; }
    const edit = S.route.view === "edit"; const id = edit ? S.route.id : uid("m");
    const base = edit ? strip(S.matches[id]) : {status:"live", createdAt:Date.now(), clock:{half:1, base:0, running:false, startedAt:null}};
    const data = {...base, team:d.team, opponent:d.opponent.trim(), date:d.date, time:d.time || "", rdv:d.rdv || "", place:d.place, address:(d.address || "").trim(), refs:d.place === "Domicile" ? [(d.ref1 || "").trim(), (d.ref2 || "").trim()].filter(Boolean) : [], halfLen:Math.max(5, Math.min(45, +d.halfLen || 30)), femaleDouble:!!d.femaleDouble, lineup:d.lineup, gks:d.lineup.filter(id => pl(id).gk), season:d.season || seasonFromDate(d.date) || curSeason()};
    if (data.compo){   // le terrain suit la convocation
      const keep = new Set(data.lineup), c = Object.fromEntries(SLOTS.map(x => [x.k, (data.compo[x.k] || []).filter(i => keep.has(i))]));
      const placed = new Set(Object.values(c).flat()), add = data.lineup.filter(i => !placed.has(i));
      data.compo = placeIds(c, add, new Set(add)); data.lineup = [...new Set(Object.values(data.compo).flat())];
    }
    data.derby = !!(d.derby && d.team);
    let twinData = null;
    if (data.derby){
      const oth = otherTeam(d.team), tw = data.twin && S.matches[data.twin], tid = tw ? data.twin : uid("m");
      data.opponent = teamName(oth, data.season); data.twin = tid;
      const tb = tw ? strip(tw) : {status:"live", createdAt:Date.now(), clock:{half:1, base:0, running:false, startedAt:null}, lineup:[], gks:[]};
      twinData = [tid, {...tb, team:oth, opponent:teamName(d.team, data.season), derby:true, twin:id, date:data.date, time:data.time, rdv:data.rdv, place:data.place, address:data.address, refs:data.refs, halfLen:data.halfLen, femaleDouble:data.femaleDouble, season:data.season}];
    } else if (base.derby){ data.twin = null; }
    try { await Store.put("matches", id, data); if (twinData) await Store.put("matches", twinData[0], twinData[1]); S.ui.draft = null;
      if (twinData && !(twinData[1].lineup || []).length) toast(`🔥 Derby : la fiche ${esc(teamName(twinData[1].team, data.season))} est créée aussi, pense à sa convocation`);
      if (!edit && data.date > todayIso()){ toast(`Match programmé : ${fmtLongDate(data.date, data.time)}`); location.hash = "#accueil"; } else location.hash = "#live-" + id; } catch(e){}
  } else if (ev.target.id === "loginform"){
    const FB = Store.fb; const email = $("#lg-email").value.trim(), pwd = $("#lg-pwd").value;
    try {
      if ((S.ui.loginMode || "in") === "up"){
        try { localStorage.setItem("hbcl-signup", JSON.stringify({name:($("#lg-name") || {}).value || "", ...readReqFields()})); } catch(e){}
        const cred = await FB.au.createUserWithEmailAndPassword(FB.auth, email, pwd);
        await FB.au.sendEmailVerification(cred.user);
        toast("Compte créé : valide-le avec le lien reçu par e-mail");
      } else {
        await FB.au.signInWithEmailAndPassword(FB.auth, email, pwd);
        toast("Connecté");
      }
    } catch(e){ toast(authMsg(e)); }
  } else if (ev.target.id === "meform"){
    const id = AUTH.pid, p = {...strip(S.players[id])}, v = x => document.getElementById(x).value.trim();
    Object.assign(p, {num:v("me-num"), poste:v("me-poste"), birthYear:+v("me-birth") || null, height:v("me-height"), weight:v("me-weight"), hand:v("me-hand")}); delete p.birth;
    try { await Store.put("players", id, p, {self:PUB && isSelf(id)}); toast("Fiche enregistrée"); } catch(e){}
  } else if (ev.target.id === "reqform"){
    try { await sendRequest((AUTH.user.email || "").toLowerCase(), {name:$("#rq-name").value, ...readReqFields()}); toast("Demande envoyée à Jules"); render(); } catch(e){ handleWriteError(e); }
  } else if (ev.target.id === "pwform"){
    await changePwd();
  } else if (ev.target.id === "kitform"){
    const d = {streamKey:$("#kit-key").value.trim(), server:$("#kit-server").value.trim() || "rtmp://live.twitch.tv/app", ytKey:$("#kit-ytkey").value.trim(), notes:$("#kit-notes").value.trim(), at:Date.now()};
    try { await Store.put("private", "live", d); S.kit = d; S.ui.kitEdit = false; toast("Kit live enregistré"); render(); } catch(e){}
  } else if (ev.target.id === "vidform"){
    const m = S.matches[S.route.id], url = $("#vid-url").value.trim();
    if (!/^https?:\/\//.test(url)){ toast("Colle un lien qui commence par https://"); return; }
    const videos = [...(m.videos || []), {url, kind:$("#vid-kind").value, title:$("#vid-title").value.trim(), at:Date.now()}];
    try { await Store.put("matches", m.id, {...strip(m), videos}); toast(videoEmbed(url) ? "Vidéo ajoutée" : "Lien ajouté (ce site ne s'intègre pas, il s'ouvrira dans un onglet)"); } catch(e){}
  } else if (ev.target.id === "evform"){
    const cur = S.ui.evEdit, e = {id:cur === "new" ? uid("e") : cur, emoji:(document.querySelector('input[name="ev-emo"]:checked') || {}).value || "🎉",
      title:$("#ev-title").value.trim(), date:$("#ev-date").value, time:$("#ev-time").value, place:$("#ev-place").value.trim(), note:$("#ev-note").value.trim()};
    if (!e.title || !e.date){ toast("Il faut au moins un titre et une date"); return; }
    try { await saveEvents([...clubEvents().filter(x => x.id !== e.id), e].sort((a, b) => a.date.localeCompare(b.date))); S.ui.evEdit = null; toast("Événement enregistré"); render(); } catch(err){}
  } else if (ev.target.id === "ideaform"){
    await sendIdea();
  } else if (ev.target.id === "debriefform"){
    const m = S.matches[S.route.id], txt = $("#db-text").value.trim();
    const sel = $("#db-pid"), pid = sel ? sel.value : "", by = sel ? (pid ? pl(pid).name : (m.debriefPid ? "" : m.debriefBy || "")) : $("#db-by").value.trim();
    const d = {...strip(m), debrief:txt, debriefBy:by, debriefAt:Date.now()}; if (sel){ if (pid) d.debriefPid = pid; else delete d.debriefPid; }
    try { await Store.put("matches", m.id, d); S.ui.editDebrief = null; toast("Débrief enregistré"); render(); } catch(e){}
  } else if (ev.target.id === "siteform"){
    try { const sd = {...(S.site || {}), twitch:$("#tw-chan").value.trim()}; delete sd.id; await Store.put("config", "site", sd); toast("Chaîne Twitch enregistrée"); } catch(e){}
  } else if (ev.target.id === "teamsform"){
    await saveTeamNames();
  } else if (ev.target.id === "invform"){
    await inviteEditor($("#inv-name").value, $("#inv-email").value);
  } else if (ev.target.id === "pfform"){
    const id = S.route.id; const p = {...S.players[id]}; delete p.id;
    const v = x => document.getElementById(x).value.trim();
    const self = PUB && isSelf(id);
    Object.assign(p, {num:v("pf-num"), poste:v("pf-poste"), birthYear:+v("pf-birth") || null, height:v("pf-height"), weight:v("pf-weight"), hand:v("pf-hand")}); delete p.birth;
    if (document.getElementById("pf-notag")) p.noTag = document.getElementById("pf-notag").checked;
    if (!self){ Object.assign(p, {name:v("pf-name") || p.name, team:v("pf-team")}); if (p.poste === "Gardien") p.gk = true; }
    try { await Store.put("players", id, p, {self}); S.ui.editP = null; toast("Fiche enregistrée"); render(); } catch(e){}
  } else if (ev.target.id === "pform"){
    const name = $("#p-name").value.trim(); if (!name) return;
    try { await Store.put("players", uid("p"), {name, sex:$("#p-sex").value, gk:$("#p-gk").value === "1" || $("#p-poste").value === "Gardien", poste:$("#p-poste").value, team:$("#p-team").value, active:true}); toast(esc(name) + " ajouté·e à l'effectif"); ev.target.reset(); $("#p-name").focus(); } catch(e){}
  }
});
async function deleteMatch(id){
  try {
    toast("Suppression en cours…");
    const evs = (await Store.getAll("events")).filter(e => e.matchId === id);
    for (const e of evs) await Store.del("events", e.id);
    await Store.del("matches", id); S.allEvents = null; toast("Match et stats supprimés");
  } catch(e){}
}
async function exportCsv(){
  const m = S.matches[S.route.id]; if (!m) return;
  const rows = [["mi-temps","minute","type","resultat","joueur","sexe","7m"]].concat(S.events.map(e => [e.half, e.min, e.kind === "tir" ? "tir" : e.kind === "gb" ? "gardien" : e.kind === "tm" ? "temps mort" : "sanction", e.res, e.pid ? pl(e.pid).name : "", e.pid ? pl(e.pid).sex : "", e.seven ? "oui" : ""]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
  const fn = `stats_${(m.opponent || "match").replace(/[^A-Za-z0-9]+/g, "_")}_${m.date || ""}.csv`;
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], {type:"text/csv;charset=utf-8"}));
  const a = document.createElement("a"); a.href = url; a.download = fn; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
