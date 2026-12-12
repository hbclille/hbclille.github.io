/* HBCL · Stats d'un match */
"use strict";
const CHARTS = [];
function viewStats(){
  const m = S.matches[S.route.id];
  if (!m) return `<div class="empty"><b>Match introuvable</b><a class="btn" href="#accueil">Retour aux matchs</a></div>`;
  const st = matchStats(m, S.events); const T = st.T; CHARTS.length = 0;
  const H = st.H, n = st.n;
  const labels = Array.from({length:n}, (_, i) => i + 1);
  const succ = st.cum.map(c => c.shots ? Math.round(100 * c.goals / c.shots) : null);
  const save = st.cum.map(c => c.faced ? Math.round(100 * c.saves / c.faced) : null);
  CHARTS.push({id:"c-score", type:"line", labels, half:H, series:[
    {name:esc(mTeamName(m)), color:"var(--us)", values:st.cum.map(c => c.us)},
    {name:esc(m.opponent || "Adversaire"), color:"var(--them)", values:st.cum.map(c => c.them)}]});
  CHARTS.push({id:"c-shots", type:"line", labels, half:H, series:[
    {name:"Tirs", color:"var(--them)", values:st.cum.map(c => c.shots)},
    {name:"Buts", color:"var(--us)", values:st.cum.map(c => c.goals)}]});
  CHARTS.push({id:"c-pct", type:"line", labels, half:H, yMax:100, unit:" %", series:[
    {name:"Réussite au tir", color:"var(--us)", values:succ},
    {name:"Arrêts gardiens", color:"var(--them)", values:save}]});
  const blocks = []; for (let s = 0; s < n; s += 5){ const sl = st.tl.slice(s, s + 5); blocks.push({label:`${s}-${Math.min(s + 5, n)}'`, us:sl.reduce((a, t) => a + t.us, 0), them:sl.reduce((a, t) => a + t.them, 0)}); }
  CHARTS.push({id:"c-blocks", type:"bars", labels:blocks.map(b => b.label), half:H / 5, series:[
    {name:esc(mTeamName(m)), color:"var(--us)", values:blocks.map(b => b.us)},
    {name:esc(m.opponent || "Adversaire"), color:"var(--them)", values:blocks.map(b => b.them)}]});

  const lineupIds = new Set([...(m.lineup || []), ...Object.keys(st.P)]);
  const rows = [...lineupIds].map(id => ({id, p:pl(id), s:st.P[id] || {tirs:0,buts:0,arret:0,cote:0,rate:0,pts:0,st:0,sb:0,deux:0,jaune:0,rouge:0,h:[{tirs:0,buts:0},{tirs:0,buts:0}]}}))
    .filter(r => !(r.p.gk && !r.s.tirs && !r.s.deux && !r.s.jaune && !r.s.rouge))
    .sort((a, b) => byPts(a.s, b.s) || b.s.tirs - a.s.tirs);
  const maxShots = Math.max(1, ...rows.map(r => r.s.tirs));
  const totalP = rows.reduce((a, r) => { for (const k of ["tirs","buts","arret","cote","rate","pts","st","sb","deux","jaune","rouge"]) a[k] = (a[k] || 0) + (r.s[k] || 0); a.h0t = (a.h0t||0) + r.s.h[0].tirs; a.h0b = (a.h0b||0) + r.s.h[0].buts; a.h1t = (a.h1t||0) + r.s.h[1].tirs; a.h1b = (a.h1b||0) + r.s.h[1].buts; return a; }, {});
  const sc = {us:T.us, them:T.them};
  const result = sc.us > sc.them ? "Victoire" : sc.us < sc.them ? "Défaite" : "Match nul";
  const best = rows[0] && rows[0].s.buts ? rows[0] : null;
  const gkRows = Object.entries(st.G);
  const hasRate = rows.some(r => r.s.rate);

  return `<div class="row" style="align-items:flex-end"><div><div class="eyebrow">${esc(fmtDate(m.date))} · ${esc(m.place || "")}</div>
    <h1>${esc(mTeamName(m))} ${sc.us} – ${sc.them} ${esc(m.opponent || "")}</h1></div>
    <div class="row sp">${m.debrief || canDebrief(m) ? `<a class="btn small ${m.debrief ? "primary" : ""}" href="#debrief-${m.id}">${m.debrief ? "📝 Lire le débrief" : "+ Débrief"}</a>` : ""}${PUB ? "" : `<a class="btn small" href="#live-${m.id}">Saisie</a><button class="btn small" data-act="csv">Exporter CSV</button>`}</div></div>
  ${(m.videos || []).length ? `<a class="debrief-teaser" href="#stats-${m.id}" data-act="goto-videos"><b>▶ Replay disponible</b><span>${(m.videos || []).map(v => esc(v.title || VKIND[v.kind] || "Vidéo")).join(" · ")}</span><u>Voir la vidéo</u></a>` : ""}
  ${m.debrief ? `<a class="debrief-teaser" href="#debrief-${m.id}"><b>📝 Débrief${m.debriefBy ? " de " + esc(m.debriefBy) : ""}</b><span>${esc(m.debrief.replace(/@/g, "").replace(/\s+/g, " ").slice(0, 220))}${m.debrief.length > 220 ? "…" : ""}</span><u>Lire la suite</u></a>` : ""}
  ${videosBlock(m)}
  ${isPlayed(m) && S.events.length && feat("partage") ? `<div class="row" style="margin-top:12px">${shareResultBtn(m)}</div>` : ""}
  ${isPlayed(m) ? awardsBlock(m, S.events) : ""}
  ${isPlayed(m) ? milestonesBlock(m, S.events) : ""}
  ${voteBox(m)}
  ${feat("pronos") && pronosOf(m.id).length ? `<div class="section">${pronoBox(m)}</div>` : ""}
  ${!S.events.length ? `<div class="empty" style="margin-top:16px"><b>Pas encore de données pour ce match</b><span>Les graphiques apparaissent dès la première action saisie.</span><a class="btn primary" href="#live-${m.id}">Ouvrir la saisie</a></div>` : `
  <div class="section"><div class="kpis">
    <div class="kpi"><div class="l">${result}</div><div class="v num">${sc.us} – ${sc.them}</div><div class="d">${T.goals} buts marqués${st.dbl ? ` dont ${st.gF} de filles (×2)` : ""}</div></div>
    <div class="kpi"><div class="l">Réussite au tir</div><div class="v num">${fmtPct(pct(T.goals, T.shots))}</div><div class="d">${T.goals} buts sur ${T.shots} tirs</div></div>
    <div class="kpi"><div class="l">Arrêts gardiens</div><div class="v num">${fmtPct(pct(T.saves, T.faced))}</div><div class="d">${T.saves} arrêts sur ${T.faced} tirs cadrés</div></div>
    <div class="kpi"><div class="l">Meilleur·e buteur·se</div><div class="v" style="font-size:28px">${best ? esc(best.p.name) : "–"}</div><div class="d">${best ? `${butsPts(best.s)} · ${fmtPct(pct(best.s.buts, best.s.tirs))}` : ""}</div></div>
    <div class="kpi"><div class="l">Mi-temps</div><div class="v num">${st.cum[H - 1].us} – ${st.cum[H - 1].them}</div><div class="d">2e MT : ${T.us - st.cum[H - 1].us} – ${T.them - st.cum[H - 1].them}</div></div>
    <div class="kpi"><div class="l">Sanctions</div><div class="v num">${totalP.deux || 0}<span style="font-size:18px"> × 2'</span></div><div class="d">${totalP.jaune || 0} jaune · ${totalP.rouge || 0} rouge</div></div>
  </div></div>
  <div class="section"><div class="cgrid">
    ${chartBox("c-score", "Évolution du score", "Points cumulés minute par minute, buts des filles comptés selon la règle du match")}
    ${chartBox("c-blocks", "Points par tranche de 5 minutes", "Les temps forts et les trous d'air du match")}
    ${chartBox("c-shots", "Tirs et buts cumulés", "L'écart entre les deux courbes, ce sont les tirs ratés")}
    ${chartBox("c-pct", "Réussite et arrêts au fil du match", "Pourcentages cumulés depuis le coup d'envoi")}
  </div>
  <details><summary>Voir les données minute par minute</summary>
    <div class="tablewrap" style="margin-top:8px;max-height:320px;overflow:auto"><table><thead><tr><th>Minute</th><th>Score</th><th>Tirs</th><th>Buts</th><th>Tirs cadrés subis</th><th>Arrêts</th></tr></thead><tbody>
    ${st.tl.map((t, i) => (t.shots || t.faced || t.them) ? `<tr><td>${i + 1}'</td><td>${st.cum[i].us} – ${st.cum[i].them}</td><td>${t.shots}</td><td>${t.goals}</td><td>${t.faced}</td><td>${t.saves}</td></tr>` : "").join("")}
    </tbody></table></div></details></div>

  <div class="section"><h2>Joueurs de champ</h2>
    <div class="cbox"><div class="legend"><span><i class="dot" style="background:var(--us)"></i>But</span><span><i class="dot" style="background:var(--them)"></i>Arrêté</span><span><i class="dot" style="background:var(--miss)"></i>À côté / poteau</span>${hasRate ? '<span><i class="dot" style="background:var(--neutral)"></i>Manqué (non précisé)</span>' : ""}</div>
    ${rows.filter(r => r.s.tirs).map(r => `<div class="pbar-row"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.p.name)}</b>
      <div style="width:${Math.max(8, 100 * r.s.tirs / maxShots)}%"><div class="bar" title="${r.s.buts} buts, ${r.s.arret} arrêtés, ${r.s.cote} à côté${r.s.rate ? ", " + r.s.rate + " manqués" : ""}">
      ${[["but","var(--us)"],["arret","var(--them)"],["cote","var(--miss)"],["rate","var(--neutral)"]].map(([k, c]) => (k === "but" ? r.s.buts : r.s[k]) ? `<i style="flex:${k === "but" ? r.s.buts : r.s[k]};background:${c}"></i>` : "").join("")}</div></div>
      <span class="num muted" style="text-align:right">${r.s.buts}/${r.s.tirs} · ${fmtPct(pct(r.s.buts, r.s.tirs))}</span></div>`).join("") || '<p class="muted">Aucun tir saisi.</p>'}
    </div>
    <div class="tablewrap"><table><thead><tr><th>Joueur</th><th>Buts</th><th>Tirs</th><th>%</th><th>Pts</th><th>1re MT</th><th>2e MT</th><th>Arrêtés</th><th>À côté</th><th>7 m</th><th>2'</th><th>J</th><th>R</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td class="name"><a class="plink" href="#joueur-${r.id}">${esc(r.p.name)}</a>${r.p.sex === "F" ? ' <span class="chip f">F</span>' : ""}</td><td>${r.s.buts}</td><td>${r.s.tirs}</td><td>${fmtPct(pct(r.s.buts, r.s.tirs))}</td><td>${r.s.pts}</td><td>${r.s.h[0].buts}/${r.s.h[0].tirs}</td><td>${r.s.h[1].buts}/${r.s.h[1].tirs}</td><td>${r.s.arret}</td><td>${r.s.cote}</td><td>${r.s.st ? r.s.sb + "/" + r.s.st : "–"}</td><td>${r.s.deux || ""}</td><td>${r.s.jaune || ""}</td><td>${r.s.rouge || ""}</td></tr>`).join("")}
      <tr class="total"><td>Équipe</td><td>${totalP.buts || 0}</td><td>${totalP.tirs || 0}</td><td>${fmtPct(pct(totalP.buts, totalP.tirs))}</td><td>${totalP.pts || 0}</td><td>${totalP.h0b || 0}/${totalP.h0t || 0}</td><td>${totalP.h1b || 0}/${totalP.h1t || 0}</td><td>${totalP.arret || 0}</td><td>${totalP.cote || 0}</td><td>${totalP.st ? totalP.sb + "/" + totalP.st : "–"}</td><td>${totalP.deux || ""}</td><td>${totalP.jaune || ""}</td><td>${totalP.rouge || ""}</td></tr>
    </tbody></table></div>
    <div class="kpis">
      <div class="kpi"><div class="l">Buts des garçons</div><div class="v num">${st.gH}</div><div class="d">${st.gH + st.gF ? Math.round(100 * st.gH / (st.gH + st.gF)) : 0} % des buts</div></div>
      <div class="kpi"><div class="l">Buts des filles</div><div class="v num">${st.gF}</div><div class="d">${st.dbl ? `${2 * st.gF} points au score` : `${st.gF} points`}</div></div>
    </div>
  </div>

  <div class="section"><h2>Gardiens</h2>
    ${gkRows.length ? `<div class="kpis">${gkRows.map(([id, g]) => `<div class="kpi"><div class="l">${id === "_" ? "Non précisé" : `<a class="plink" href="#joueur-${id}">${esc(pl(id).name)}</a>`}</div><div class="v num">${fmtPct(pct(g.arrets, g.cadres))}</div>
      <div class="d">${g.arrets} arrêts / ${g.cadres} tirs cadrés · ${g.buts} buts encaissés</div>
      <div class="d">1re MT ${g.h[0].arrets}/${g.h[0].cadres} · 2e MT ${g.h[1].arrets}/${g.h[1].cadres}${g.cote ? ` · ${g.cote} hors cadre` : ""}</div>
      <div class="bar" style="margin-top:8px"><i style="flex:${g.arrets};background:var(--them)"></i><i style="flex:${g.buts};background:var(--miss)"></i></div></div>`).join("")}</div>
      <div class="legend"><span><i class="dot" style="background:var(--them)"></i>Arrêts</span><span><i class="dot" style="background:var(--miss)"></i>Buts encaissés</span></div>` : '<p class="muted">Aucun tir adverse saisi.</p>'}
  </div>`}`;
}
function chartBox(id, title, sub){
  const c = CHARTS.find(x => x.id === id);
  return `<div class="cbox"><h3>${title}</h3><div class="sub">${sub}</div>
    <div class="legend">${c.series.map(s => `<span><i class="dot" style="background:${s.color}"></i>${s.name}</span>`).join("")}</div>
    <div class="chart" id="${id}"></div></div>`;
}
