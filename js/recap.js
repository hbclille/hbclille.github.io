/* HBCL · La rétro du mois, en « stories » : résultats de chaque équipe, stars du mois, faits marquants.
   S'ouvre toute seule à la première visite d'un nouveau mois (une fois par appareil), et reste disponible depuis la page Saison. */
"use strict";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const ymLabel = ym => { const [y, mo] = ym.split("-").map(Number); return MOIS[mo - 1] + " " + y; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const prevYm = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const RECAP_SEEN = "hbcl-recap-seen";
const STORY_MS = 7000;

/* mois qui ont au moins un match joué (du plus récent au plus ancien) ; le mois en cours n'a sa rétro qu'une fois terminé */
function recapMonths(){
  const now = todayIso().slice(0, 7);
  return [...new Set(matchesArr().filter(m => m.date && isPlayed(m) && m.date.slice(0, 7) < now).map(m => m.date.slice(0, 7)))].sort().reverse();
}
/* rétros déjà regardées sur cet appareil (pour les pastilles façon Instagram) */
const RECAP_LIST = "hbcl-recap-vus";
const seenMonths = () => { try { return JSON.parse(localStorage.getItem(RECAP_LIST) || "[]"); } catch(e){ return []; } };
const markSeen = ym => { try { const l = seenMonths(); if (!l.includes(ym)){ l.push(ym); localStorage.setItem(RECAP_LIST, JSON.stringify(l)); } localStorage.setItem(RECAP_SEEN, ym); } catch(e){} };
const MOIS_COURT = ["janv.", "févr.", "mars", "avril", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
function recapRing(){
  if (!feat("gamification")) return "";
  const months = recapMonths(); if (!months.length) return "";
  const seen = seenMonths();
  return `<div class="storyring" role="list" aria-label="Rétros des mois passés">${months.map(ym => { const [y, mo] = ym.split("-");
    return `<button class="sr-item ${seen.includes(ym) ? "seen" : "new"}" role="listitem" data-act="recap-open" data-ym="${ym}" aria-label="Rétro de ${ymLabel(ym)}${seen.includes(ym) ? " (déjà vue)" : " (nouvelle)"}">
      <span class="sr-ring"><span class="sr-face"><img src="img/hbcl-96.png" alt=""><b>${MOIS_COURT[+mo - 1]}</b></span></span><small>${MOIS_COURT[+mo - 1]} ${y.slice(2)}</small></button>`; }).join("")}</div>`;
}

function recapData(ym){
  const list = awardedMatches(m => (m.date || "").startsWith(ym));
  const teams = TEAMS.map(t => {
    const ms = list.filter(x => x.m.team === t.id).map(x => ({...x, st:matchStats(x.m, x.evs)}));
    if (!ms.length) return null;
    const W = ms.filter(x => x.st.T.us > x.st.T.them).length, L = ms.filter(x => x.st.T.us < x.st.T.them).length;
    const tally = {}, add = (pid, k, v = 1) => { if (!pid || pid === "_") return; (tally[pid] ||= {mvp:0, buts:0, pts:0, arrets:0, cadres:0, butsF:0, donkey:0, rating:0})[k] += v; };
    for (const x of ms){
      for (const [pid, P] of Object.entries(x.st.P)){ add(pid, "buts", P.buts); add(pid, "pts", P.pts); add(pid, "rating", playerRating(P, x.st.G[pid])); if (pl(pid).sex === "F") add(pid, "butsF", P.buts); }
      for (const [pid, G] of Object.entries(x.st.G)){ add(pid, "arrets", G.arrets); add(pid, "cadres", G.cadres); }
      if (x.aw.mvp) add(x.aw.mvp.pid, "mvp"); if (x.aw.donkey) add(x.aw.donkey.pid, "donkey");
    }
    const T = Object.entries(tally).filter(([pid]) => S.players[pid]);
    const pick = (f, s) => T.filter(([, v]) => f(v)).sort((a, b) => s(b[1]) - s(a[1]))[0];
    return {t, ms, W, L, D:ms.length - W - L,
      gf:ms.reduce((a, x) => a + x.st.T.us, 0), ga:ms.reduce((a, x) => a + x.st.T.them, 0),
      mvp:pick(v => v.mvp > 0, v => v.mvp * 100 + v.rating), top:pick(v => v.buts > 0, v => v.pts * 1000 + v.buts),
      topF:pick(v => v.butsF > 0, v => v.butsF), gk:pick(v => v.cadres >= 5, v => v.arrets + v.arrets / v.cadres),
      donkey:pick(v => v.donkey > 0, v => v.donkey)};
  }).filter(Boolean);
  // faits marquants, tous matchs du mois confondus
  const all = teams.flatMap(x => x.ms), facts = [];
  const big = all.filter(x => x.st.T.us > x.st.T.them).sort((a, b) => (b.st.T.us - b.st.T.them) - (a.st.T.us - a.st.T.them))[0];
  if (big) facts.push(["💥", "La plus large victoire", `${mTeamName(big.m)} ${big.st.T.us} – ${big.st.T.them} ${big.m.opponent || ""}`]);
  const goals = [...all].sort((a, b) => (b.st.T.us + b.st.T.them) - (a.st.T.us + a.st.T.them))[0];
  if (goals) facts.push(["🔥", "Le match le plus fou", `${goals.st.T.us + goals.st.T.them} buts entre ${mTeamName(goals.m)} et ${goals.m.opponent || ""}`]);
  let perf = null; for (const x of all) for (const [pid, P] of Object.entries(x.st.P)) if (S.players[pid] && (!perf || P.buts > perf.b)) perf = {pid, b:P.buts, m:x.m};
  if (perf && perf.b >= 3) facts.push(["🎯", "La perf' du mois", `${pl(perf.pid).name} : ${perf.b} buts contre ${perf.m.opponent || "l'adversaire"}`]);
  let wall = null; for (const x of all) for (const [pid, G] of Object.entries(x.st.G)) if (S.players[pid] && G.cadres >= 8 && (!wall || G.arrets / G.cadres > wall.r)) wall = {pid, r:G.arrets / G.cadres, G, m:x.m};
  if (wall) facts.push(["🧱", "Le mur du mois", `${pl(wall.pid).name} : ${wall.G.arrets} arrêts sur ${wall.G.cadres} contre ${wall.m.opponent || "l'adversaire"}`]);
  const der = all.find(x => x.m.derby);
  if (der) facts.push(["⚔️", "Derby lillois", `${mTeamName(der.m)} ${der.st.T.us} – ${der.st.T.them} ${der.m.opponent || ""}`]);
  return {ym, teams, facts, n:new Set(all.map(x => x.m.derby && x.m.twin ? [x.m.id, x.m.twin].sort().join() : x.m.id)).size};
}

const face = pid => { const p = pl(pid); return `<span class="st-face">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p.name))}</span>`; };
function starLine(label, ic, e, txt){ return e ? `<div class="st-star">${face(e[0])}<div><small>${ic} ${label}</small><b>${esc(pl(e[0]).name)}</b><span>${txt(e[1])}</span></div></div>` : ""; }

function recapSlides(ym){
  const d = recapData(ym), L = cap(ymLabel(ym)), slides = [];
  if (!d.teams.length) return slides;
  const gf = d.teams.reduce((a, x) => a + x.gf, 0), W = d.teams.reduce((a, x) => a + x.W, 0);
  slides.push({cls:"st-cover", html:`<img class="st-logo" src="img/hbcl.png" alt=""><small>La rétro du mois</small><h2>${L}</h2>
    <div class="st-kpis"><div><b>${d.n}</b><span>match${d.n > 1 ? "s" : ""}</span></div><div><b>${gf}</b><span>buts marqués</span></div><div><b>${W}</b><span>victoire${W > 1 ? "s" : ""}</span></div></div>
    <p class="st-hint">Touche à droite pour avancer, à gauche pour revenir</p>`});
  for (const x of d.teams){
    const n = esc(teamName(x.t.id, curSeason()));
    slides.push({cls:"st-team t-" + x.t.id, html:`<small>${L}</small><h2>${n}</h2>
      <div class="st-bilan"><span class="w">${x.W}V</span><span class="d">${x.D}N</span><span class="l">${x.L}D</span></div>
      <div class="st-results">${x.ms.map(r => { const res = r.st.T.us > r.st.T.them ? "w" : r.st.T.us < r.st.T.them ? "l" : "d";
        return `<div class="st-res ${res}"><span>${esc(fmtDate(r.m.date).slice(0, 5))}</span><b>${esc(r.m.opponent || "")}</b><em class="num">${r.st.T.us} – ${r.st.T.them}</em></div>`; }).join("")}</div>
      <p class="st-foot">${x.gf} buts marqués · ${x.ga} encaissés</p>`});
    slides.push({cls:"st-stars t-" + x.t.id, html:`<small>${n} · ${L}</small><h2>Les stars du mois</h2>
      ${starLine("MVP du mois", "⭐", x.mvp, v => `${v.mvp} fois MVP`)}
      ${starLine("Meilleur buteur", "🎯", x.top, v => butsPts(v))}
      ${x.topF && (!x.top || x.topF[0] !== x.top[0]) ? starLine("Meilleure buteuse", "💫", x.topF, v => `${v.butsF} buts`) : ""}
      ${starLine("Meilleur gardien", "🧤", x.gk, v => `${v.arrets} arrêts · ${Math.round(100 * v.arrets / v.cadres)} %`)}`});
  }
  if (d.facts.length) slides.push({cls:"st-facts", html:`<small>${L}</small><h2>Les faits marquants</h2>
    ${d.facts.map(([ic, t, v]) => `<div class="st-fact"><span>${ic}</span><div><small>${t}</small><b>${esc(v)}</b></div></div>`).join("")}`});
  const phs = typeof monthPhotos === "function" && S.photosLoaded ? monthPhotos(ym).slice(0, 4) : [];
  if (phs.length) slides.push({cls:"st-photos", html:`<small>${L}</small><h2>Le mois en photos</h2>
    <div class="st-phgrid n${phs.length}">${phs.map(p => `<figure>${typeof phImg === "function" ? phImg(p) : `<img src="${esc(p.thumb)}" alt="">`}<figcaption>📷 ${esc(p.by || "")}${reactsOf(p.id).n ? ` · ${reactsOf(p.id).n} ❤` : ""}</figcaption></figure>`).join("")}</div>
    <p class="st-foot">Poste les tiennes dans l'onglet Photos !</p>`});
  const donk = d.teams.map(x => x.donkey).filter(Boolean).sort((a, b) => b[1].donkey - a[1].donkey)[0];
  const next = typeof upcomingMatches === "function" ? upcomingMatches().slice(0, 3) : [];
  slides.push({cls:"st-end", html:`<small>${L}</small><h2>À suivre…</h2>
    ${donk ? `<div class="st-fact"><span>🫏</span><div><small>Bonnet d'âne du mois (avec tendresse)</small><b>${esc(pl(donk[0]).name)}</b><em>Le mois prochain, c'est le bon !</em></div></div>` : ""}
    ${feat("activite") && actWinners()[ym] ? `<div class="st-fact"><span>👑</span><div><small>Supporter du mois (le plus présent sur le site)</small><b>${esc(actWinners()[ym].name)}</b><em>${actWinners()[ym].days} jours de visite · ${fmtDur(actWinners()[ym].seconds)}</em></div></div>` : ""}
    ${next.length ? `<div class="st-next"><small>Prochains matchs</small>${next.map(m => `<div><b>${esc(mTeamName(m))}</b> – ${esc(m.opponent || "")} <span>${esc(fmtDate(m.date))}${m.time ? " · " + esc(m.time.replace(":", "h")) : ""}</span></div>`).join("")}</div>` : ""}
    <p class="st-hint">Allez le HBCL ! 💛🖤</p>`});
  return slides;
}

/* ---- lecteur de stories ---- */
let storyTimer = null;
function storyHost(){ let h = document.getElementById("stories"); if (!h){ h = document.createElement("div"); h.id = "stories"; document.body.appendChild(h); } return h; }
async function openRecap(ym){
  if (!S.allEvents) await loadSeason();
  if (typeof photosReady === "function") await photosReady();
  const slides = recapSlides(ym); if (!slides.length){ toast("Pas de match saisi ce mois-là"); return; }
  S.ui.story = {ym, i:0, slides}; markSeen(ym);
  drawStory(); safeRender();
}
function drawStory(){
  const st = S.ui.story, h = storyHost(); clearTimeout(storyTimer);
  if (!st){ h.innerHTML = ""; document.documentElement.classList.remove("story-open"); return; }
  const s = st.slides[st.i];
  document.documentElement.classList.add("story-open");
  h.innerHTML = `<div class="story" role="dialog" aria-label="La rétro du mois">
    <div class="st-bars">${st.slides.map((_, k) => `<i class="${k < st.i ? "done" : k === st.i ? "on" : ""}"><b style="animation-duration:${STORY_MS}ms"></b></i>`).join("")}</div>
    <button class="st-x" data-act="story-close" aria-label="Fermer">✕</button>
    <div class="st-slide ${s.cls}">${s.html}</div>
    <button class="st-nav prev" data-act="story-prev" aria-label="Précédent"></button><button class="st-nav next" data-act="story-next" aria-label="Suivant"></button>
  </div>`;
  storyTimer = setTimeout(() => storyGo(1), STORY_MS);
}
function storyGo(d){
  const st = S.ui.story; if (!st) return;
  const i = st.i + d; if (i >= st.slides.length){ S.ui.story = null; } else st.i = Math.max(0, i);
  drawStory();
}
addEventListener("keydown", e => { if (!S.ui.story) return; if (e.key === "Escape"){ S.ui.story = null; drawStory(); } else if (e.key === "ArrowRight") storyGo(1); else if (e.key === "ArrowLeft") storyGo(-1); });

/* ouverture automatique : première visite du mois, s'il y a eu des matchs le mois précédent */
let recapChecked = false;
async function maybeAutoRecap(){
  if (recapChecked || !feat("gamification") || !S.loaded || !S.loaded.matches || !S.loaded.players) return;
  if (["live", "edit", "nouveau", "compo"].includes(S.route.view)) return;
  recapChecked = true;
  const ym = prevYm(); let seen = null; try { seen = localStorage.getItem(RECAP_SEEN); } catch(e){}
  if (seen && seen >= ym) return;
  if (!matchesArr().some(m => (m.date || "").startsWith(ym) && isPlayed(m))) return;
  if (recapMonths().includes(ym)) openRecap(ym);
}
function recapButton(){
  const ring = recapRing(); if (!ring) return "";
  return `<div class="section recapcta"><h3 style="margin:0 0 2px">📸 Les rétros du mois</h3><p class="muted" style="margin:0 0 8px">Résultats, stars et faits marquants de chaque équipe, en stories. Pastille en couleur = pas encore vue.</p>${ring}</div>`;
}
