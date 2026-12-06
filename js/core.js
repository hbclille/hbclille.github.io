/* HBCL · Données : équipes, stockage (Firebase ou démo), comptes, saisons, temps morts, résumé, logos */
"use strict";
let PUB = true;
/* Deux équipes fixes (Lille 1 et Lille 2) ; leur nom affiché peut changer chaque saison (config/teams dans la base). */
const TEAMS = [{id:"vaselille", slot:"Lille 1", name:"Vaselille"}, {id:"lillicoptere", slot:"Lille 2", name:"Lill'icoptère"}];
const nameSeason = sn => sn && sn !== "all" ? sn : curSeason();
function teamName(id, sn){
  const t = TEAMS.find(t => t.id === id); if (!t) return "Équipe à préciser";
  const cfg = ((S.teamCfg || {})[nameSeason(sn)] || {})[id];
  if (cfg) return cfg;
  // pas de nom pour cette saison : on reprend celui de la saison précédente la plus récente, sinon le nom par défaut
  const prev = Object.keys(S.teamCfg || {}).filter(k => k <= nameSeason(sn) && (S.teamCfg[k] || {})[id]).sort().pop();
  return prev ? S.teamCfg[prev][id] : t.name;
}
const mTeamName = m => teamName(m.team, seasonOf(m));
const teamOpt = (id, sn) => { const t = TEAMS.find(t => t.id === id); return `${t.slot} · ${teamName(id, sn)}`; };
const logoKey = (id, sn) => { const t = TEAMS.find(t => t.id === id); return t && teamName(id, sn) === t.name ? id : "club"; };
const RES_LABEL = {but:"But", arret:"Arrêté", cote:"À côté / poteau", rate:"Manqué"};
const GB_LABEL = {arret:"Arrêt", but:"But encaissé", butF:"But encaissé (fille)", cote:"Tir adverse à côté"};
const SANC_LABEL = {deux:"2 minutes", jaune:"Carton jaune", rouge:"Carton rouge"};

const S = {
  mode: "loading", readOnly: false,
  players: {}, matches: {}, events: [], evMatch: null, allEvents: null,
  loaded: {players:false, matches:false},
  route: {view:"accueil", id:null},
  ui: {tab:"joueurs", sheet:null, seven:false, confirm:null, draft:null, sort:{k:"pts", d:-1}, seasonTeam:"all"}
};
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pct = (a, b) => b ? Math.round(100 * a / b) : null;
const fmtPct = v => v == null ? "–" : v + " %";
const $ = s => document.querySelector(s);

/* ---- Stockage : Firebase (site en ligne) ou démo (données locales de cet appareil) ---- */
function fbReady(){
  return new Promise(r => {
    if (window.HBCL_FB !== undefined) return r(window.HBCL_FB);
    window.addEventListener("hbcl-fb", () => r(window.HBCL_FB), {once:true});
    setTimeout(() => r(window.HBCL_FB || null), 12000);
  });
}
const Store = {
  fb: null, local: null, subs: [],
  async init(){
    const FB = await fbReady();
    if (FB && FB.db){ this.fb = FB; S.mode = "cloud"; return; }
    S.mode = "local"; S.fbError = FB && FB.error;
    try { this.local = JSON.parse(localStorage.getItem("hbcl-demo-v1") || "null"); } catch(e){}
    if (!this.local){
      try { const d = await (await fetch("data/import.json")).json(); this.local = {players:d.players || {}, matches:d.matches || {}, events:d.events || {}}; }
      catch(e){ this.local = {players:{}, matches:{}, events:{}}; }
    }
  },
  saveLocal(){ try { localStorage.setItem("hbcl-demo-v1", JSON.stringify(this.local)); } catch(e){} this.subs.forEach(s => s.fire()); },
  sub(coll, filter, cb, onErr){
    if (this.fb){
      const {fs, db} = this.fb;
      let q = fs.collection(db, coll);
      if (filter) q = fs.query(q, fs.where(filter[0], "==", filter[1]));
      return fs.onSnapshot(q, snap => cb(snap.docs.map(d => ({id:d.id, ...d.data()})), snap.metadata), e => onErr && onErr(e));
    }
    const s = {fire: () => {
      const all = Object.entries(this.local[coll] || {}).map(([id, d]) => ({id, ...d}));
      cb(filter ? all.filter(d => d[filter[0]] === filter[1]) : all, {fromCache:false});
    }};
    this.subs.push(s); setTimeout(s.fire, 0);
    return () => { this.subs = this.subs.filter(x => x !== s); };
  },
  async getAll(coll){
    if (this.fb){ const {fs, db} = this.fb; const snap = await fs.getDocs(fs.collection(db, coll)); return snap.docs.map(d => ({id:d.id, ...d.data()})); }
    return Object.entries(this.local[coll] || {}).map(([id, d]) => ({id, ...d}));
  },
  async get(coll, id){
    if (this.fb){ const {fs, db} = this.fb; const d = await fs.getDoc(fs.doc(db, coll, id)); return d.exists() ? {id, ...d.data()} : null; }
    const d = (this.local[coll] || {})[id]; return d ? {id, ...d} : null;
  },
  async put(coll, id, data, opt){
    if (S.readOnly && !(opt && opt.self)){ toast("Connecte-toi avec un accès de saisie pour modifier les stats."); throw new Error("ro"); }
    if (coll === "players" && data && "birth" in data){ data = {...data}; delete data.birth; } // jamais de date de naissance complète (fiche publique)
    if (this.fb){
      const {fs, db} = this.fb;
      try { await fs.setDoc(fs.doc(db, coll, id), data); } catch(e){ handleWriteError(e); throw e; }
      return;
    }
    (this.local[coll] ||= {})[id] = data; this.saveLocal();
  },
  async del(coll, id, opt){
    if (S.readOnly && !(opt && opt.self)){ toast("Connecte-toi avec un accès de saisie pour modifier les stats."); throw new Error("ro"); }
    if (this.fb){ const {fs, db} = this.fb; try { await fs.deleteDoc(fs.doc(db, coll, id)); } catch(e){ handleWriteError(e); throw e; } return; }
    delete (this.local[coll] || {})[id]; this.saveLocal();
  }
};
function handleWriteError(e){
  const code = e && e.code;
  if (code === "permission-denied"){ toast("Ton compte n'a pas les droits de saisie. Demande un accès à Jules."); }
  else if (code === "resource-exhausted") toast("Quota Firebase atteint pour aujourd'hui. Réessaie demain.");
  else toast("Enregistrement impossible pour l'instant. Vérifie ta connexion et réessaie.");
}

/* ---- comptes (Firebase Auth) ---- */
const AUTH = {user:null, role:"viewer", super:false, pid:null, request:false, admins:[], editors:[], unsubEditors:null, links:[], requests:[], unsubs:[]};
const SEXL = {H:"Garçon", F:"Fille", X:"Non précisé"};
const sexLabel = x => SEXL[x] || "Non précisé";
const sexOpts = cur => Object.entries(SEXL).map(([k, v]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${k === "X" ? "Ne se prononce pas" : v}</option>`).join("");
const HANDS = ["Droitier", "Gaucher", "Ambidextre"];
const handSel = (attrs, cur) => `<select ${attrs}><option value="">—</option>${HANDS.map(x => `<option ${cur === x ? "selected" : ""}>${x}</option>`).join("")}</select>`;
const isSelf = pid => !!(AUTH.user && AUTH.pid && AUTH.pid === pid && AUTH.user.emailVerified);
const canEditP = pid => !PUB || isSelf(pid);
const isAdmin = () => AUTH.role === "admin";
const isSuper = () => isAdmin() && AUTH.super;
const ROLES_FN = () => ({player:"Joueur : modifie sa fiche", editor:"Liveur : saisie des matchs en direct",
  ...Object.fromEntries(TEAMS.map(t => ["captain:" + t.id, `Capitaine ${t.slot} · ${teamName(t.id, curSeason())} : compos + saisie`])),
  admin:"Admin : tout, dont les accès"});
const roleLabel = r => (ROLES_FN()[r] || r).split(" :")[0];
const canCompo = m => isAdmin() || (AUTH.role === "editor" && AUTH.captain && (!m.team || AUTH.captain === m.team));
const roleSel = (attrs, cur) => `<select ${attrs}>${Object.entries(ROLES_FN()).filter(([k]) => k !== "admin" || isSuper() || cur === "admin").map(([k, v]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${v}</option>`).join("")}</select>`;
const NOTIFY_URL = "https://formsubmit.co/ajax/jules.letombe@gmail.com";
function applyRole(){
  PUB = !(AUTH.role === "admin" || AUTH.role === "editor");
  S.readOnly = PUB;
  const show = (k, on) => { const a = document.querySelector(`[data-nav="${k}"]`); if (a) a.hidden = !on; };
  show("effectif", true); show("acces", isAdmin());
  const nl = document.getElementById("navLogin");
  if (nl){
    const u = AUTH.user, ini = u ? (u.email || "?")[0].toUpperCase() : "";
    nl.classList.toggle("on", !!u); nl.classList.toggle("pend", AUTH.role === "pending");
    nl.setAttribute("aria-label", u ? (AUTH.role === "pending" ? "Valider mon e-mail" : "Mon compte") : "Connexion");
    nl.title = u ? (u.email || "") : "Connexion pour la saisie";
    nl.innerHTML = u ? `<span class="av">${esc(ini)}</span><span class="lbl-long">${AUTH.role === "pending" ? "Valider l'e-mail" : "Mon compte"}</span>`
      : `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span class="lbl-long">Connexion</span>`;
  }
  if (isAdmin() && Store.fb && !AUTH.unsubEditors){
    const re = () => { if (S.route.view === "acces" || S.route.view === "effectif") render(); else updateBadges(); };
    AUTH.unsubEditors = Store.sub("editors", null, docs => { AUTH.editors = docs.sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id, "fr")); re(); });
    AUTH.unsubs = [Store.sub("admins", null, docs => { AUTH.admins = docs; re(); }), Store.sub("links", null, docs => { AUTH.links = docs; re(); }), Store.sub("requests", null, docs => { AUTH.requests = docs.sort((a, b) => (b.at || 0) - (a.at || 0)); re(); }), Store.sub("ideas", null, docs => { AUTH.ideas = docs.sort((a, b) => (b.at || 0) - (a.at || 0)); re(); }), Store.sub("signups", null, docs => { AUTH.signups = docs; re(); })];
  }
  if (!isAdmin() && AUTH.unsubEditors){ AUTH.unsubEditors(); AUTH.unsubs.forEach(f => f && f()); AUTH.unsubEditors = null; AUTH.unsubs = []; AUTH.editors = []; AUTH.links = []; AUTH.requests = []; AUTH.admins = []; AUTH.ideas = []; AUTH.signups = []; }
}
/* suivi des inscriptions : permet aux admins de repérer les comptes bloqués (e-mail jamais validé, pas de demande…) */
async function trackSignup(u, extra){
  try {
    const FB = Store.fb, email = (u.email || "").toLowerCase(); if (!FB || !email) return;
    let name = ""; try { name = (JSON.parse(localStorage.getItem("hbcl-signup") || "{}").name || "").slice(0, 80); } catch(e){}
    const d = {email, verified:!!u.emailVerified, last:Date.now(), created:Date.parse(u.metadata && u.metadata.creationTime) || Date.now(), ...(name ? {name} : {}), ...(extra || {})};
    await FB.fs.setDoc(FB.fs.doc(FB.db, "signups", email), d, {merge:true});
  } catch(e){}
}
async function resolveRole(u){
  const FB = Store.fb;
  AUTH.user = u || null;
  AUTH.role = "viewer"; AUTH.super = false; AUTH.captain = null;
  if (!u){ return; }
  trackSignup(u);
  if (!u.emailVerified){ AUTH.role = "pending"; return; }
  const email = (u.email || "").toLowerCase();
  AUTH.super = email === String(FB.ADMIN_EMAIL || "").toLowerCase();
  if (AUTH.super) AUTH.role = "admin";
  else {
    try { const a = await FB.fs.getDoc(FB.fs.doc(FB.db, "admins", email)); if (a.exists()) AUTH.role = "admin"; } catch(e){}
    if (AUTH.role !== "admin"){ try { const d = await FB.fs.getDoc(FB.fs.doc(FB.db, "editors", email)); AUTH.role = d.exists() ? "editor" : "viewer"; AUTH.captain = d.exists() && d.data().role === "captain" ? d.data().team : null; } catch(e){ AUTH.role = "viewer"; } }
  }
  try { const l = await FB.fs.getDoc(FB.fs.doc(FB.db, "links", email)); AUTH.pid = l.exists() ? l.data().pid : null; } catch(e){ AUTH.pid = null; }
  if (AUTH.role === "viewer"){
    try { const r = await FB.fs.getDoc(FB.fs.doc(FB.db, "requests", email)); AUTH.request = r.exists();
      if (r.exists()) AUTH.request = r.data();
      if (!AUTH.pid && !r.exists() && !localStorage.getItem("hbcl-req-" + email)){
        let info = {}; try { info = JSON.parse(localStorage.getItem("hbcl-signup") || "{}"); } catch(e){}
        await sendRequest(email, info);
        try { localStorage.setItem("hbcl-req-" + email, "1"); } catch(e){}
      }
    } catch(e){}
  }
}
function authMsg(e){
  const c = (e && e.code) || "";
  return ({
    "auth/invalid-credential":"E-mail ou mot de passe incorrect.", "auth/wrong-password":"E-mail ou mot de passe incorrect.",
    "auth/user-not-found":"Aucun compte avec cet e-mail.", "auth/invalid-email":"Cet e-mail n'est pas valide.",
    "auth/email-already-in-use":"Un compte existe déjà avec cet e-mail : utilise « Mot de passe oublié ».",
    "auth/weak-password":"Mot de passe trop court : 6 caractères minimum.", "auth/too-many-requests":"Trop d'essais. Attends quelques minutes.",
    "auth/network-request-failed":"Pas de connexion internet."
  })[c] || "Ça n'a pas marché. Réessaie dans un instant.";
}
function randomPwd(){ const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, b => "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 56]).join("") + "!7"; }

/* ---- fonctions utilitaires sur les données ---- */
const playersArr = () => Object.values(S.players).sort((a, b) => a.name.localeCompare(b.name, "fr"));
const pl = id => S.players[id] || (id === "_" || !id ? {name:"Gardien non précisé", sex:"H"} : {name:"Joueur supprimé", sex:"H"});
/* ---- saisons (1er juillet → 30 juin) ---- */
const seasonFromDate = d => { if (!d) return null; const [y, mo] = d.split("-").map(Number); return mo >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`; };
const curSeason = () => { const n = new Date(); return seasonFromDate(`${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-01`); };
const seasonOf = m => m.season || seasonFromDate(m.date) || "2025-2026";
const seasonsList = () => [...new Set([curSeason(), ...Object.values(S.matches).map(seasonOf)])].sort().reverse();
function selSeason(){
  if (S.ui.season) return S.ui.season;
  const cur = curSeason();
  return cur;   // current season by default (2026–2027); "Toutes les saisons" stays one click away
}
const inFilter = (m, team = S.ui.seasonTeam) => (selSeason() === "all" || seasonOf(m) === selSeason()) && (team === "all" || m.team === team);
function filterBar(withTeam = true){
  const ss = selSeason(), team = S.ui.seasonTeam, st = 'style="border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:8px"';
  return `<div class="row filters">
    <label class="f" style="flex-direction:row;align-items:center;gap:8px">Saison <select id="season-sel" ${st}>${seasonsList().map(x => `<option value="${x}" ${ss === x ? "selected" : ""}>${x.replace("-", "–")}</option>`).join("")}<option value="all" ${ss === "all" ? "selected" : ""}>Toutes les saisons</option></select></label>
    ${withTeam ? `<label class="f" style="flex-direction:row;align-items:center;gap:8px">Équipe <select id="season-team" ${st}><option value="all" ${team === "all" ? "selected" : ""}>Tout le club</option>${TEAMS.map(t => `<option value="${t.id}" ${team === t.id ? "selected" : ""}>${esc(teamOpt(t.id, ss))}</option>`).join("")}</select></label>` : ""}
  </div>`;
}
const POSTES = ["Gardien", "Ailier gauche", "Ailier droit", "Arrière gauche", "Arrière droit", "Pivot", "Demi-centre"];
const inTeam = (p, team) => !team || teamIdByName(p.team) === team;
const lineupPool = d => playersArr().filter(p => (p.active !== false || d.lineup.includes(p.id)) && (S.ui.allPlayers || inTeam(p, d.team) || d.lineup.includes(p.id)));
const posteSel = (attrs, cur) => `<select ${attrs}><option value="">—</option>${POSTES.map(x => `<option ${cur === x ? "selected" : ""}>${x}</option>`).join("")}</select>`;
const matchesArr = () => Object.values(S.matches).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));
const halfName = h => h === 1 ? "1re MT" : "2e MT";
const matchGks = m => (m.gks || (m.lineup || []).filter(id => pl(id).gk)).filter(id => (m.lineup || []).includes(id));

// calcul commun au site et à l'overlay : js/shared.js
const matchStats = (m, evs) => computeMatchStats(m, evs, id => pl(id).sex);
/* ---- temps morts : 3 par équipe et par match, 2 au plus par mi-temps ---- */
function tmoCount(evs, side, half){ const t = evs.filter(e => e.kind === "tm" && e.res === side); return {all:t.length, half:t.filter(e => (e.half || 1) === half).length}; }
const tmoSideName = (m, side) => side === "us" ? mTeamName(m) : (m.opponent || "Adversaire");
/* ---- résumé d'après-match (calculé à « Fin du match », stocké sur le match) ---- */
function buildSummary(m, evs){
  const st = matchStats(m, evs), H = st.H;
  const top = Object.entries(st.P).filter(([, x]) => x.buts).sort((a, b) => byPts(a[1], b[1])).slice(0, 3)
    .map(([pid, x]) => ({pid, name:pl(pid).name, buts:x.buts, pts:x.pts, tirs:x.tirs}));
  const g = Object.entries(st.G).filter(([pid, x]) => pid !== "_" && x.cadres).sort((a, b) => b[1].arrets - a[1].arrets)[0];
  const mt = st.cum[H - 1] || {us:0, them:0};
  return {top, gk:g ? {pid:g[0], name:pl(g[0]).name, arrets:g[1].arrets, cadres:g[1].cadres} : null, mt:{us:mt.us, them:mt.them},
    tirs:st.T.shots, buts:st.T.goals, arrets:st.T.saves, cadres:st.T.faced};
}
function postMatchBox(m, title){
  const sc = m.score || {us:0, them:0}, sm = m.summary;
  const res = sc.us > sc.them ? ["w", "Victoire"] : sc.us < sc.them ? ["l", "Défaite"] : ["", "Match nul"];
  return `<section class="pmbox">
    <div class="pm-h"><span class="eyebrow">${esc(title || "Après-match")} · ${esc(fmtDate(m.date))}</span><span class="chip ${res[0]}">${res[1]}</span></div>
    <div class="pm-score"><span>${esc(mTeamName(m))}</span><b class="num">${sc.us} – ${sc.them}</b><span>${esc(m.opponent || "Adversaire")}</span></div>
    ${sm ? `<div class="pm-sub muted num">Mi-temps ${sm.mt.us} – ${sm.mt.them} · ${sm.buts} buts sur ${sm.tirs} tirs · ${sm.arrets} arrêts</div>
    <div class="pm-grid">
      <div><div class="l">Meilleurs buteurs</div>${sm.top.length ? sm.top.map((x, i) => `<div class="pm-row"><span>${["🥇","🥈","🥉"][i]} <a class="plink" href="#joueur-${x.pid}">${esc(x.name)}</a></span><b class="num">${ptsLab(x)}</b></div>`).join("") : `<div class="muted">–</div>`}</div>
      <div><div class="l">Gardien</div>${sm.gk ? `<div class="pm-row"><span>🧤 <a class="plink" href="#joueur-${sm.gk.pid}">${esc(sm.gk.name)}</a></span><b class="num">${sm.gk.arrets} arrêts</b></div><div class="muted num" style="font-size:13px">${fmtPct(pct(sm.gk.arrets, sm.gk.cadres))} des tirs cadrés</div>` : `<div class="muted">–</div>`}</div>
    </div>` : ""}
    <div class="row" style="margin-top:12px"><a class="btn small primary" href="#stats-${m.id}">Stats du match</a>${(m.videos || []).length ? `<a class="btn small" href="#stats-${m.id}">▶ Revoir le match</a>` : ""}${m.debrief ? `<a class="btn small" href="#debrief-${m.id}">📝 Lire le débrief</a>` : canDebrief(m) ? `<a class="btn small" href="#debrief-${m.id}">+ Débrief</a>` : ""}</div>
  </section>`;
}
const scoreOf = (m, evs) => { const s = matchStats(m, evs); return {us:s.T.us, them:s.T.them}; };


/* ---- logos ---- */
const LOGO = {
  club: `<img class="crest" src="img/hbcl-96.png" alt="">`,
  lillicoptere: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#F5C400"/><path d="M5 8h30" stroke="#16150F" stroke-width="2.6" stroke-linecap="round"/><path d="M20 8v4" stroke="#16150F" stroke-width="2.6"/><path d="M20 12l-3 5h6z" fill="#16150F"/><rect x="16.5" y="17" width="7" height="16" fill="#16150F"/><rect x="14" y="23" width="12" height="3" fill="#16150F"/><rect x="12" y="33" width="16" height="3" rx="1" fill="#16150F"/><rect x="18.8" y="19.5" width="2.4" height="2.4" fill="#F5C400"/><circle cx="20" cy="29.5" r="1.6" fill="#F5C400"/></svg>`,
  vaselille: `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#16150F"/><rect x="11" y="7" width="18" height="6" rx="2" fill="#F5C400"/><path d="M10 15h20v15a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z" fill="#F5C400"/><rect x="13" y="20" width="14" height="9" rx="2" fill="#16150F"/><text x="20" y="27.4" text-anchor="middle" font-family="Big Shoulders Display,Impact,sans-serif" font-weight="900" font-size="7" fill="#F5C400">VL</text><path d="M26 16.5c1.5 1 2 3 2 5" stroke="#fff" stroke-opacity=".7" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`
};
function teamIdByName(n){ const t = TEAMS.find(t => t.name === n || t.id === n); return t ? t.id : null; }
function ctxSeason(){ const v = S.route.view, m = S.matches[S.route.id]; return ["live","stats","edit"].includes(v) && m ? seasonOf(m) : v === "nouveau" && S.ui.draft ? S.ui.draft.season : selSeason(); }
function contextTeam(){
  const v = S.route.view, id = S.route.id;
  if (["live","stats","edit"].includes(v)) return teamIdByName((S.matches[id] || {}).team);
  if (v === "nouveau" && S.ui.draft) return teamIdByName(S.ui.draft.team);
  if (v === "joueur") return teamIdByName((S.players[id] || {}).team);
  if (v === "saison" && S.ui.seasonTeam !== "all") return S.ui.seasonTeam;
  return null;
}
function updateMark(){
  const t = contextTeam();
  const el = document.getElementById("markLogo"); if (!el) return;
  const sn = ctxSeason(), key = t ? logoKey(t, sn) : "club";
  if (el.dataset.k !== key){ el.dataset.k = key; el.innerHTML = LOGO[key]; }
  document.getElementById("markTitle").textContent = t ? teamName(t, sn) : "HBCL Stats";
  document.getElementById("markSub").textContent = t ? "Handball Club de Lille" : TEAMS.map(x => teamName(x.id, sn)).join(" · ");
}
/* animations des logos : une par logo */
let eggBusy = false;
function egg(){
  if (eggBusy) return true; eggBusy = true;
  const k = (document.getElementById("markLogo") || {}).dataset?.k || "club";
  const d = document.createElement("div"); d.className = "egg egg-" + k;
  if (k === "lillicoptere") d.innerHTML = `<div class="egg-heli">${LOGO.lillicoptere}<i></i></div><p>On décolle ensemble,<br>l'ego reste au sol.</p>`;
  else if (k === "vaselille") d.innerHTML = `<div class="egg-slide"><span class="trail"></span>${LOGO.vaselille}</div><p>Ça glisse<br>tout seul !</p>`;
  else d.innerHTML = `<div class="egg-crest">${LOGO.club}</div><div class="confetti">${Array.from({length:28}, (_, i) => `<b style="--x:${(Math.random() * 2 - 1).toFixed(2)};--d:${(Math.random() * .5).toFixed(2)}s;--c:${i % 2 ? "#F5C400" : "#16150F"}"></b>`).join("")}</div><p>Allez<br>le HBCL !</p>`;
  document.body.appendChild(d);
  setTimeout(() => { d.remove(); eggBusy = false; }, 3600);
  return true;
}
