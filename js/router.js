/* HBCL · Routes (#accueil, #live-…), navigation, derby (fiches jumelles) */
"use strict";
function parseHash(){
  const h = (location.hash || "#accueil").slice(1);
  const dm = h.match(/^direct(?:-([A-Za-z0-9]+))?$/); if (dm) return {view:"direct", id:dm[1] || null};
  const mm = h.match(/^(live|stats|edit|joueur|compo|debrief)-([A-Za-z0-9]+)$/);
  if (mm){
    if (PUB && mm[1] === "live") return {view:"stats", id:mm[2]};
    if (PUB && mm[1] === "edit") return {view:"accueil", id:null};
    return {view:mm[1], id:mm[2]};
  }
  if (PUB && h === "nouveau") return {view:"accueil", id:null};
  if (h === "acces" && !isAdmin()) return {view:"connexion", id:null};
  if (["accueil","saison","effectif","nouveau","connexion","acces","kit","legal","galerie"].includes(h)) return {view:h, id:null};
  return {view:"accueil", id:null};
}
let evUnsub = null, ev2Unsub = null;
/* derby : les deux équipes du club jouent l'une contre l'autre → deux fiches de match jumelles (une par équipe) */
const otherTeam = id => (TEAMS.find(t => t.id !== id) || {}).id || "";
const twinOf = m => m && m.derby && m.twin ? S.matches[m.twin] || null : null;
function syncTwin(){
  const m = ["live", "direct"].includes(S.route.view) ? S.matches[S.route.id] : null, tw = twinOf(m), tid = tw ? tw.id : null;
  if (tid === S.evTwin) return;
  if (ev2Unsub) ev2Unsub(); ev2Unsub = null; S.events2 = []; S.evTwin = tid;
  if (tid) ev2Unsub = Store.sub("events", ["matchId", tid], docs => { S.events2 = docs.sort(evSort); render(); }, () => {});
}
/* « Tout le club » : un derby n'apparaît qu'une fois (la fiche de Lille 1 porte les liens vers celle de Lille 2) */
const tIdx = id => TEAMS.findIndex(t => t.id === id);
// la fiche gardée : celle de l'équipe du capitaine connecté, sinon Lille 1
const derbyMain = m => { const tw = twinOf(m); if (!tw) return true; const pref = AUTH.captain && [m.team, tw.team].includes(AUTH.captain) ? AUTH.captain : TEAMS[0].id; return m.team === pref; };
function oneDerby(list){ const ids = new Set(list.map(m => m.id)); return list.filter(m => !(m.derby && m.twin && ids.has(m.twin) && !derbyMain(m))); }
const evsOf = mid => mid === S.evMatch ? S.events : mid === S.evTwin ? (S.events2 || []) : [];
const gkOnOf = m => { const g = matchGks(m); return (m.gkOn && g.includes(m.gkOn)) ? m.gkOn : (g[0] || null); };
const NAV = {stack:[], last:location.hash || "#accueil", back:false};
function hashLabel(hs){
  const r = (hs || "#accueil").slice(1); const mm = r.match(/^(live|stats|edit|joueur)-([A-Za-z0-9]+)$/);
  if (mm){ const id = mm[2];
    if (mm[1] === "joueur") return "la fiche de " + ((S.players[id] || {}).name || "joueur");
    const m = S.matches[id]; const vs = m ? " " + (m.opponent || "") : "";
    return mm[1] === "stats" ? "stats du match" + vs : mm[1] === "live" ? "la saisie du match" + vs : "les réglages du match"; }
  return {saison:"la saison", effectif:"l'effectif", nouveau:"la création du match", connexion:"la connexion", galerie:"la galerie", acces:"la gestion des accès"}[r] || "le calendrier";
}
function parentHash(){
  const v = S.route.view, id = S.route.id;
  if (v === "joueur") return "#saison";
  if (v === "stats" || v === "edit") return PUB ? "#accueil" : "#live-" + id;
  return "#accueil";
}
function backBar(){
  const v = S.route.view;
  if (["accueil","saison","effectif","connexion","acces","direct","galerie"].includes(v) && !NAV.stack.length) return "";
  const target = NAV.stack.length ? NAV.stack[NAV.stack.length - 1] : parentHash();
  return `<button class="backbar" data-act="nav-back"><span aria-hidden="true">←</span> ${esc(("Retour à " + hashLabel(target)).replace("Retour à le ", "Retour au ").replace("Retour à les ", "Retour aux "))}</button>`;
}
function onRoute(){
  tellParent();
  S.route = parseHash(); S.ui.sheet = null; S.ui.confirm = null;
  if (S.route.view !== "edit" && S.route.view !== "nouveau") S.ui.draft = null;
  if (S.route.view === "direct" && !S.route.id){ const lm = liveMatches()[0]; S.route.directAuto = true; if (lm) S.route.id = lm.id; }
  const id = (S.route.view === "live" || S.route.view === "stats" || S.route.view === "direct") ? S.route.id : null;
  if (id !== S.evMatch){
    if (evUnsub) evUnsub(); evUnsub = null; S.events = []; S.evMatch = id; S.evLoaded = false;
    if (id) evUnsub = Store.sub("events", ["matchId", id], docs => { S.events = docs.sort(evSort); S.evLoaded = true; render(); }, () => { S.evLoaded = true; render(); });
  }
  if ((["saison", "joueur", "effectif"].includes(S.route.view) || (S.route.view === "stats" && feat("records"))) && !S.allEvents) loadSeason();   // l'effectif en a besoin pour les joueurs « shiny »
  if (S.route.view !== "joueur" || (S.ui.framePreview && S.ui.framePreview.pid !== S.route.id)){ S.ui.framePreview = null; S.ui.cardPreview = null; }
  if (S.route.view !== "joueur") S.ui.editP = null;
  if (S.route.view !== "galerie") S.ui.phFilter = "";
  render(); window.scrollTo(0, 0);
}
async function loadSeason(){
  try { S.allEvents = await Store.getAll("events"); } catch(e){ S.allEvents = []; }
  render();
}
