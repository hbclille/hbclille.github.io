/* HBCL · Lot « records » : records du club, jalons de carrière, course au meilleur buteur de la saison.
   Calculé à partir des actions saisies, rien n'est enregistré. */
"use strict";

const MILESTONES = {
  buts:   {list:[10, 25, 50, 100, 150, 200, 300], icon:"⚽", one:"but", many:"buts"},
  arrets: {list:[25, 50, 100, 200, 300, 500], icon:"🧤", one:"arrêt", many:"arrêts"},
  matchs: {list:[10, 25, 50, 100, 150], icon:"👕", one:"match", many:"matchs"},
};

/* totaux de carrière d'un joueur (toutes saisons), avant ou après un match donné */
function careerTotals(pid, untilMatch){
  const t = {buts:0, arrets:0, matchs:0};
  for (const {m, st} of awardedMatches()){
    if (untilMatch && (m.date + m.id) >= (untilMatch.date + untilMatch.id)) continue;
    const P = st.P[pid], G = st.G[pid]; if (!P && !G) continue;
    t.matchs++; if (P) t.buts += P.buts; if (G) t.arrets += G.arrets;
  }
  return t;
}
/* jalons franchis pendant un match : comparaison avant / après */
function milestonesInMatch(m, evs){
  if (!S.allEvents) return [];
  const st = matchStats(m, evs), out = [];
  for (const pid of new Set([...Object.keys(st.P), ...Object.keys(st.G)])){
    if (!S.players[pid]) continue;
    const before = careerTotals(pid, m), now = {buts:before.buts + (st.P[pid] ? st.P[pid].buts : 0), arrets:before.arrets + (st.G[pid] ? st.G[pid].arrets : 0), matchs:before.matchs + 1};
    for (const k in MILESTONES) for (const n of MILESTONES[k].list) if (before[k] < n && now[k] >= n) out.push({pid, k, n});
  }
  return out;
}
function milestonesBlock(m, evs){
  if (!feat("records")) return "";
  const l = milestonesInMatch(m, evs); if (!l.length) return "";
  return `<div class="section"><h3>🎉 Jalons franchis pendant ce match</h3><div class="mstones">${l.map(x => { const d = MILESTONES[x.k];
    return `<a class="mstone" href="#joueur-${x.pid}"><span>${d.icon}</span><b>${x.n}<sup>e</sup> ${d.one}</b><small>${esc(pl(x.pid).name)}</small></a>`; }).join("")}</div></div>`;
}
/* fiche joueur : jalons atteints et le prochain cap */
function careerBlock(pid){
  if (!feat("records") || !S.allEvents) return "";
  const t = careerTotals(pid); if (!t.matchs) return "";
  const keeper = t.arrets > t.buts, keys = keeper ? ["matchs", "arrets"] : ["matchs", "buts"];
  return `<div class="section"><h3>Carrière au club</h3><div class="career">${keys.map(k => { const d = MILESTONES[k], got = d.list.filter(n => t[k] >= n), next = d.list.find(n => t[k] < n);
    const prevN = got.length ? got[got.length - 1] : 0, pctv = next ? Math.round(100 * (t[k] - prevN) / (next - prevN)) : 100;
    return `<div class="car-row"><div class="car-top"><b>${d.icon} ${t[k]} ${t[k] > 1 ? d.many : d.one}</b>${next ? `<small>plus que <b>${next - t[k]}</b> avant le cap des ${next}</small>` : "<small>tous les caps franchis !</small>"}</div>
      <div class="car-bar"><i style="width:${pctv}%"></i></div>
      <div class="car-badges">${d.list.map(n => `<span class="${t[k] >= n ? "on" : ""}">${n}</span>`).join("")}</div></div>`; }).join("")}</div></div>`;
}

/* petits titres affichés en haut de la fiche (vétéran, buteur invétéré…), calculés sur toute la carrière au club */
function playerTitles(pid){
  if (!feat("records") || !S.allEvents || typeof awardedMatches !== "function") return [];
  let mj = 0, buts = 0, tirs = 0, arrets = 0, st7 = 0, sb7 = 0, best = 0; const seasons = new Set();
  for (const {m, st} of awardedMatches()){
    const P = st.P[pid], G = st.G[pid]; if (!P && !G) continue;
    mj++; seasons.add(seasonOf(m));
    if (P){ buts += P.buts; tirs += P.tirs; st7 += P.st || 0; sb7 += P.sb || 0; best = Math.max(best, P.buts); }
    if (G) arrets += G.arrets;
  }
  const T = [];
  const add = (ok, icon, label, why) => { if (ok) T.push({icon, label, why}); };
  add(mj >= 100, "🏛️", "Monument du club", `${mj} matchs avec le club`);
  add(mj >= 50 && mj < 100, "🎖️", "Vétéran", `${mj} matchs avec le club`);
  add(mj >= 25 && mj < 50, "🧱", "Pilier", `${mj} matchs avec le club`);
  add(buts >= 100, "🔥", "Buteur invétéré", `${buts} buts au club`);
  add(buts >= 50 && buts < 100, "🎯", "Gâchette", `${buts} buts au club`);
  add(arrets >= 200, "🏰", "Muraille", `${arrets} arrêts au club`);
  add(arrets >= 100 && arrets < 200, "🧤", "Rempart", `${arrets} arrêts au club`);
  add(tirs >= 30 && buts / tirs >= .7, "🔭", "Sniper", `${Math.round(100 * buts / tirs)} % de réussite sur ${tirs} tirs`);
  add(st7 >= 5 && sb7 / st7 >= .8, "🧊", "Sang-froid à 7 m", `${sb7} jets de 7 m réussis sur ${st7}`);
  add(best >= 8, "🎆", "Feu d'artifice", `${best} buts en un seul match`);
  add(seasons.size >= 3, "💛", "Fidèle", `${seasons.size} saisons au club`);
  return T.slice(0, 4);
}
const titlesRow = pid => { const t = playerTitles(pid); return t.length ? `<div class="ptitles">${t.map(x => `<button class="chip ttl" data-act="ttl" data-why="${esc(x.icon + " " + x.label + " : " + x.why)}" title="${esc(x.why)}">${x.icon} ${esc(x.label)}</button>`).join("")}</div>` : ""; };

/* records du club (selon la saison et l'équipe choisies sur la page Saison) */
function clubRecords(){
  const list = awardedMatches(m => inFilter(m));
  if (!list.length) return null;
  const best = (rows, f) => rows.reduce((a, r) => (f(r) > (a ? f(a) : -Infinity) ? r : a), null);
  const indiv = list.flatMap(x => Object.entries(x.st.P).filter(([pid]) => S.players[pid]).map(([pid, P]) => ({pid, P, x})));
  const gks = list.flatMap(x => Object.entries(x.st.G).filter(([pid]) => S.players[pid]).map(([pid, G]) => ({pid, G, x})));
  const R = [];
  const b1 = best(indiv, r => r.P.buts); if (b1 && b1.P.buts) R.push(["⚽", "Plus de buts dans un match", `${pl(b1.pid).name} · ${b1.P.buts} buts`, `contre ${b1.x.m.opponent || "?"} · ${fmtDate(b1.x.m.date)}`, b1.pid]);
  const b2 = best(gks, r => r.G.arrets); if (b2 && b2.G.arrets) R.push(["🧤", "Plus d'arrêts dans un match", `${pl(b2.pid).name} · ${b2.G.arrets} arrêts`, `contre ${b2.x.m.opponent || "?"} · ${fmtDate(b2.x.m.date)}`, b2.pid]);
  const b3 = best(gks.filter(r => r.G.cadres >= 10), r => r.G.arrets / r.G.cadres); if (b3) R.push(["🧱", "Meilleur % d'arrêts sur un match", `${pl(b3.pid).name} · ${Math.round(100 * b3.G.arrets / b3.G.cadres)} %`, `${b3.G.arrets}/${b3.G.cadres} contre ${b3.x.m.opponent || "?"}`, b3.pid]);
  const b4 = best(indiv.filter(r => r.P.tirs >= 6), r => r.P.buts / r.P.tirs); if (b4) R.push(["🎯", "Meilleure adresse sur un match", `${pl(b4.pid).name} · ${b4.P.buts}/${b4.P.tirs}`, `contre ${b4.x.m.opponent || "?"} · ${fmtDate(b4.x.m.date)}`, b4.pid]);
  const nd = list.filter(x => !x.m.derby);
  const w = best(nd.filter(x => x.st.T.us > x.st.T.them), x => x.st.T.us - x.st.T.them); if (w) R.push(["💥", "Plus large victoire", `${mTeamName(w.m)} ${w.st.T.us} – ${w.st.T.them} ${w.m.opponent || ""}`, fmtDate(w.m.date)]);
  const g = best(nd, x => x.st.T.us); if (g) R.push(["🔥", "Plus de buts marqués", `${mTeamName(g.m)} · ${g.st.T.us} buts`, `contre ${g.m.opponent || "?"} · ${fmtDate(g.m.date)}`]);
  // plus longue série de victoires, par équipe
  for (const t of TEAMS){ let cur = 0, top = 0; for (const x of nd.filter(x => x.m.team === t.id)){ cur = x.st.T.us > x.st.T.them ? cur + 1 : 0; top = Math.max(top, cur); }
    if (top >= 2) R.push(["📈", `Série de victoires · ${teamName(t.id, curSeason())}`, `${top} victoires de suite`, ""]); }
  return R;
}
function recordsBlock(){
  if (!feat("records")) return "";
  const R = clubRecords(); if (!R || !R.length) return "";
  return `<div class="section"><h3>🏆 Records ${selSeason() === "all" ? "du club" : "de la saison"}</h3><div class="records">${R.map(([ic, t, v, sub, pid]) => `<${pid ? `a href="#joueur-${pid}"` : "div"} class="record"><span class="rc-ic">${ic}</span><div><small>${t}</small><b>${esc(v)}</b>${sub ? `<em>${esc(sub)}</em>` : ""}</div></${pid ? "a" : "div"}>`).join("")}</div></div>`;
}

/* course au meilleur buteur (et au meilleur gardien) de la saison, avec l'évolution depuis la journée précédente */
function raceBlock(){
  if (!feat("records")) return "";
  const list = awardedMatches(m => inFilter(m)); if (list.length < 1) return "";
  const lastDate = list[list.length - 1].m.date;
  const tally = (rows, k) => { const t = {}; for (const {st} of rows){ for (const [pid, x] of Object.entries(k === "arrets" ? st.G : st.P)) if (S.players[pid]) t[pid] = (t[pid] || 0) + (x[k] || 0); }
    return Object.entries(t).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); };
  const race = (k, label, icon) => { const now = tally(list, k), before = tally(list.filter(x => x.m.date < lastDate), k);
    const rankBefore = Object.fromEntries(before.map(([pid], i) => [pid, i + 1]));
    if (!now.length) return "";
    return `<div class="race"><h4>${icon} ${label}</h4>${now.slice(0, 5).map(([pid, v], i) => { const rb = rankBefore[pid], mv = rb ? rb - (i + 1) : null;
      return `<a class="race-row" href="#joueur-${pid}"><span class="rk">${i + 1}</span><span class="nm">${esc(pl(pid).name)}</span><span class="mv ${mv > 0 ? "up" : mv < 0 ? "down" : ""}">${mv == null ? "🆕" : mv > 0 ? "▲" + mv : mv < 0 ? "▼" + (-mv) : "="}</span><b class="num">${v}</b></a>`; }).join("")}</div>`; };
  return `<div class="section"><h3>🏁 La course ${selSeason() === "all" ? "toutes saisons" : "de la saison"}</h3><div class="races">${race("pts", "Meilleurs buteurs (aux points)", "⚽")}${race("arrets", "Meilleurs gardiens", "🧤")}</div>
    <p class="muted" style="font-size:12px;margin:6px 0 0">▲▼ : places gagnées ou perdues depuis la journée précédente.</p></div>`;
}
