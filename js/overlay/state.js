/* HBCL overlay · État partagé (matchs, joueurs, actions reçues de Firebase) et petites fonctions d'affichage */
"use strict";
const OV = {fs:null, db:null};   // rempli par main.js une fois Firebase chargé
const DEF = {vaselille:"Vaselille", lillicoptere:"Lill'icoptère"};
let cfg = {}, players = {}, matches = {}, cur = null, unsubEv = null, lastGoal = null, firstEv = true;
const $ = id => document.getElementById(id);
const season = m => { if (m.season) return m.season; const d = m.date || todayIso(); const [y, mo] = d.split("-").map(Number); return mo >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };
const teamName = m => { const s = cfg[season(m)] || {}; return s[m.team] || DEF[m.team] || "HBCL"; };

let evs = [], evs2 = [], twinId = null, unsub2 = null, lastSnap = [];
const H = m => (m.halfLen || 30);
const initials = s => String(s || "?").split(/\s+/).map(w => w[0]).join("").slice(0, 3).toUpperCase();
const crest = `<img src="img/hbcl.png" alt="">`;
const oppCrest = m => m.derby ? crest : `<span class="opp">${esc(initials(m.opponent))}</span>`;
const fmtDate = d => d ? new Date(d + "T12:00").toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"}) : "";
const pct = (a, b) => b ? Math.round(100 * a / b) + " %" : "–";
// stats affichées : même calcul que le site (js/shared.js), mis en forme pour les écrans de l'overlay
function stats(m, half, list = evs){
  const ev = half ? list.filter(e => (e.half || 1) === half) : list;
  const st = computeMatchStats(m, [...ev].sort(evSort), pid => (players[pid] || {}).sex);
  const P = Object.entries(st.P), sum = k => P.reduce((a, [, x]) => a + (x[k] || 0), 0);
  const top = P.filter(([, x]) => x.buts).sort((a, b) => byPts(a[1], b[1])).map(([pid, x]) => ({name:(players[pid] || {}).name || "?", tirs:x.tirs, buts:x.buts, pts:x.pts}));
  const gk = Object.entries(st.G).filter(([pid]) => pid !== "_").sort((a, b) => b[1].arrets - a[1].arrets).map(([pid, x]) => ({name:(players[pid] || {}).name || "?", cadres:x.cadres, arrets:x.arrets}));
  return {us:st.T.us, them:st.T.them, tirs:st.T.shots, buts:st.T.goals, cadres:st.T.faced, arrets:st.T.saves,
    sev:sum("st"), sevB:sum("sb"), deux:sum("deux"), cartons:sum("jaune") + sum("rouge"), top, gk,
    cum:st.cum.map((c, i) => ({t:i + 1, us:c.us, them:c.them}))};
}
