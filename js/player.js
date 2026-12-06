/* HBCL · Fiche joueur */
"use strict";

/* confidentialité : seule l'année de naissance est enregistrée (la fiche joueur est publique) ; âge = celui atteint dans l'année */
const birthYearOf = p => { const y = +(p.birthYear || String(p.birth || "").slice(0, 4)); return y > 1900 && y <= new Date().getFullYear() ? y : null; };
function ageOf(p){ const y = birthYearOf(p); if (!y) return null; const a = new Date().getFullYear() - y; return a >= 0 && a < 100 ? a : null; }
function initials(n){ return String(n || "?").split(/\s+/).map(x => (x.match(/[\p{L}\p{N}]/u) || [""])[0]).join("").slice(0, 2).toUpperCase() || "?"; }   // ignore « » ( ) etc.
function playerRows(pid){
  const byM = {}; for (const e of (S.allEvents || [])) (byM[e.matchId] ||= []).push(e);
  const rows = [];
  for (const m of matchesArr().slice().reverse()){
    if (!inFilter(m, "all")) continue;
    const evs = (byM[m.id] || []).sort(evSort);
    if (!evs.length) continue;
    const present = (m.lineup || []).includes(pid) || evs.some(e => e.pid === pid);
    if (!present) continue;
    const st = matchStats(m, evs);
    rows.push({m, st, P:st.P[pid] || null, G:st.G[pid] || null, evs});
  }
  return rows;
}
function viewPlayer(){
  CHARTS.length = 0;
  const pid = S.route.id, p = S.players[pid];
  if (!p) return `<div class="empty"><b>Joueur introuvable</b><a class="btn" href="#effectif">Retour à l'effectif</a></div>`;
  if (!S.allEvents) return `<div class="eyebrow">Fiche joueur</div><h1>${esc(p.name)}</h1><div class="empty" style="margin-top:16px">Calcul des statistiques…</div>`;
  const rows = playerRows(pid);
  const isGK = !!p.gk || rows.some(r => r.G && r.G.cadres > (r.P ? r.P.tirs : 0));
  const sum = rows.reduce((a, r) => { const P = r.P || {}, G = r.G || {};
    for (const k of ["tirs","buts","arret","cote","rate","pts","st","sb","deux","jaune","rouge"]) a[k] += P[k] || 0;
    a.cad += G.cadres || 0; a.sav += G.arrets || 0; a.enc += G.buts || 0; a.gcote += G.cote || 0; return a; },
    {tirs:0,buts:0,arret:0,cote:0,rate:0,pts:0,st:0,sb:0,deux:0,jaune:0,rouge:0,cad:0,sav:0,enc:0,gcote:0});
  const rowIds = new Set(rows.map(r => r.m.id));
  const gk7 = (S.allEvents || []).filter(e => e.kind === "gb" && e.pid === pid && e.seven && rowIds.has(e.matchId));
  const gk7s = gk7.filter(e => e.res === "arret").length, gk7c = gk7.filter(e => e.res !== "cote").length;
  // rang dans le club, aux points (but de fille = 2 quand le match le prévoit, sauf à 7 m)
  const tally = {}; for (const e of (S.allEvents || [])) if (e.kind === "tir" && e.res === "but")
    tally[e.pid] = (tally[e.pid] || 0) + ((S.matches[e.matchId] || {}).femaleDouble !== false && pl(e.pid).sex === "F" && !e.seven ? 2 : 1);
  const myPts = tally[pid] || 0;
  const rank = sum.buts ? 1 + Object.values(tally).filter(v => v > myPts).length : null;
  const mj = rows.length, last = rows[rows.length - 1];
  const age = ageOf(p);
  const ph = v => v ? esc(v) : '<span class="ph">à compléter</span>';
  const labels = rows.map((r, i) => (r.m.opponent || "M" + (i + 1)).slice(0, 10));
  if (rows.length){
    if (isGK){
      CHARTS.push({id:"p-main", type:"bars", labels, series:[{name:"Arrêts", color:"var(--them)", values:rows.map(r => r.G ? r.G.arrets : 0)}, {name:"Buts encaissés", color:"var(--miss)", values:rows.map(r => r.G ? r.G.buts : 0)}]});
      CHARTS.push({id:"p-pct", type:"line", catX:true, labels, yMax:100, unit:" %", series:[{name:"% d'arrêts", color:"var(--them)", values:rows.map(r => r.G ? pct(r.G.arrets, r.G.cadres) : null)}]});
    } else {
      CHARTS.push({id:"p-main", type:"bars", labels, series:[{name:"Buts", color:"var(--us)", values:rows.map(r => r.P ? r.P.buts : 0)}, {name:"Tirs ratés", color:"var(--them)", values:rows.map(r => r.P ? r.P.tirs - r.P.buts : 0)}]});
      CHARTS.push({id:"p-pct", type:"line", catX:true, labels, yMax:100, unit:" %", series:[{name:"Réussite au tir", color:"var(--us)", values:rows.map(r => r.P ? pct(r.P.buts, r.P.tirs) : null)}]});
    }
    const buckets = [0,0,0,0,0,0], bl = ["0-10'","10-20'","20-30'","30-40'","40-50'","50-60'"];
    for (const r of rows){ const H = r.m.halfLen || 30;
      for (const e of r.evs) if (e.pid === pid && ((!isGK && e.kind === "tir" && e.res === "but") || (isGK && e.kind === "gb" && e.res === "arret"))){
        const abs = (e.half === 2 ? H : 0) + (e.min || 1); buckets[Math.min(5, Math.floor((abs - 1) / (H / 3)))]++; } }
    CHARTS.push({id:"p-min", type:"bars", labels:bl, series:[{name:isGK ? "Arrêts" : "Buts", color:isGK ? "var(--them)" : "var(--us)", values:buckets}]});
  }
  const ed = S.ui.editP === pid;
  const lastBlock = last ? (isGK && last.G ? `
      <div class="kpi"><div class="l">Arrêts</div><div class="v num">${last.G.arrets}<span style="font-size:18px"> / ${last.G.cadres}</span></div><div class="d">${fmtPct(pct(last.G.arrets, last.G.cadres))} · ${last.G.buts} buts encaissés</div></div>
      <div class="kpi"><div class="l">Par mi-temps</div><div class="v num" style="font-size:26px">${last.G.h[0].arrets}/${last.G.h[0].cadres} · ${last.G.h[1].arrets}/${last.G.h[1].cadres}</div><div class="d">arrêts / tirs cadrés, 1re puis 2e MT</div></div>` : `
      <div class="kpi"><div class="l">Buts</div><div class="v num">${last.P ? last.P.buts : 0}<span style="font-size:18px"> / ${last.P ? last.P.tirs : 0} tirs</span></div><div class="d">${fmtPct(last.P ? pct(last.P.buts, last.P.tirs) : null)} de réussite · ${last.P ? last.P.pts : 0} pts</div></div>
      <div class="kpi"><div class="l">Par mi-temps</div><div class="v num" style="font-size:26px">${last.P ? `${last.P.h[0].buts}/${last.P.h[0].tirs} · ${last.P.h[1].buts}/${last.P.h[1].tirs}` : "–"}</div><div class="d">buts / tirs, 1re puis 2e MT</div></div>
      <div class="kpi"><div class="l">Discipline</div><div class="v num">${last.P ? last.P.deux : 0}<span style="font-size:18px"> × 2'</span></div><div class="d">${last.P ? last.P.jaune : 0} jaune · ${last.P ? last.P.rouge : 0} rouge</div></div>`) : "";
  return `<section class="pcardx">
    <div class="photocol"><div class="photo${shinyCls(p.id)}${typeof hofOf === "function" && feat("halloffame") && hofOf(pid) ? " hof-photo" : feat("anciens") && p.active === false ? " rip-photo" : ""}" aria-label="Photo">${p.photo ? `<img src="${esc(p.photo)}" alt="Photo de ${esc(p.name)}">` : `<span>${esc(initials(p.name))}</span><small>Photo à venir</small>`}</div>
      ${!canEditP(p.id) ? "" : `<div class="photobtns">
        <label class="btn small primary">📷 Prendre une photo<input type="file" accept="image/*" capture="environment" data-photo="${p.id}" hidden></label>
        <label class="btn small">Choisir une image<input type="file" accept="image/*" data-photo="${p.id}" hidden></label>
        ${p.photo ? `<button class="btn small ${S.ui.confirm === "ph-" + p.id ? "danger" : ""}" data-act="del-photo" data-id="${p.id}">${S.ui.confirm === "ph-" + p.id ? "Confirmer" : "Retirer la photo"}</button>` : ""}
      </div>`}</div>
    <div class="pinfo">
      <div class="row" style="gap:8px">${p.num ? `<span class="pnum num">#${esc(p.num)}</span>` : ""}${feat("anciens") && p.active === false && !teamIdByName(p.team) ? `<span class="chip team">🪦 ${p.sex === "F" ? "Ancienne" : "Ancien"} ${p.team ? "de " + esc(p.team) : "du club"}</span>` : `<span class="chip team">${esc(teamIdByName(p.team) ? teamName(teamIdByName(p.team), selSeason()) : p.team || "Équipe à définir")}</span>`}${p.sex === "F" ? '<span class="chip f">Fille</span>' : `<span class="chip">${sexLabel(p.sex || "H")}</span>`}</div>
      <h1 style="margin-top:6px">${esc(p.name)}</h1>
      ${typeof hofBand === "function" ? hofBand(pid) : ""}
      ${feat("anciens") && p.active === false && !(typeof hofOf === "function" && feat("halloffame") && hofOf(pid)) ? `<div class="ripband">🪦 <b>A quitté le club</b>${p.leftSeason ? ` en ${esc(String(p.leftSeason).replace("-", "–"))}` : ""} · ses stats restent gravées ici, et la tribune lui est toujours ouverte.</div>` : ""}
      ${typeof titlesRow === "function" ? titlesRow(pid) : ""}
      <div class="pmeta">
        <div><span>Poste</span><b>${ph(p.poste || (p.gk ? "Gardien" : ""))}</b></div>
        <div><span>Âge</span><b>${age != null ? age + " ans" : ph("")}</b></div>
        <div><span>Taille</span><b>${p.height ? esc(p.height) + " cm" : ph("")}</b></div>
        <div><span>Poids</span><b>${p.weight ? esc(p.weight) + " kg" : ph("")}</b></div>
        <div><span>Bras fort</span><b>${p.hand ? esc(p.hand) : ph("")}</b></div>
      </div>
      ${canEditP(p.id) ? `<button class="btn small" data-act="edit-player" style="margin-top:10px">${ed ? "Fermer" : PUB ? "Modifier ma fiche" : "Modifier la fiche"}</button>` : ""}
    </div>
  </section>
  ${ed ? `<form class="form" id="pfform" style="margin-top:12px">
    <div class="fgrid">
      ${PUB ? "" : `<label class="f">Nom affiché<input id="pf-name" value="${esc(p.name)}"></label>`}
      <label class="f">Numéro<input id="pf-num" inputmode="numeric" value="${esc(p.num || "")}"></label>
      <label class="f">Poste<select id="pf-poste"><option value="">—</option>${POSTES.map(x => `<option ${p.poste === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      ${PUB ? "" : `<label class="f">Équipe<select id="pf-team"><option value="">Équipe à définir</option>${p.team && !teamIdByName(p.team) ? `<option value="${esc(p.team)}" selected>${esc(p.team)} (ancienne équipe)</option>` : ""}${TEAMS.map(t => `<option value="${t.id}" ${teamIdByName(p.team) === t.id ? "selected" : ""}>${esc(teamOpt(t.id, selSeason()))}</option>`).join("")}</select></label>`}
      <label class="f">Année de naissance<input id="pf-birth" type="number" inputmode="numeric" min="1940" max="${new Date().getFullYear()}" placeholder="ex. 1992" value="${esc(birthYearOf(p) || "")}"></label>
      <label class="f">Taille (cm)<input id="pf-height" inputmode="numeric" value="${esc(p.height || "")}"></label>
      <label class="f">Poids (kg)<input id="pf-weight" inputmode="numeric" value="${esc(p.weight || "")}"></label>
      <label class="f">Bras fort${handSel('id="pf-hand"', p.hand || "")}</label>
      ${feat("photos") ? `<label class="f chk" style="grid-column:1/-1"><input type="checkbox" id="pf-notag" ${p.noTag ? "checked" : ""}> Je ne veux pas être tagué·e sur les photos de la galerie</label>` : ""}
    </div>
    <div><button class="btn primary" type="submit">Enregistrer la fiche</button></div>
  </form>` : ""}
  ${feat("partage") ? `<div class="row" style="margin-top:12px">${sharePlayerBtn(pid)}</div>` : ""}
  ${careerBlock(pid)}
  ${feat("anciens") && p.active === false && !(S.allEvents || []).some(e => e.pid === pid) ? "" : trophyShelf(pid) + cardsBlock(pid)}
  ${playerPhotos(pid)}
  ${!rows.length ? `<div class="section">${filterBar(false)}<div class="empty" style="margin-top:12px"><b>Pas de match saisi pour ${esc(p.name)} ${selSeason() === "all" ? "" : "en " + selSeason().replace("-", "–")}</b><span>Choisis une autre saison ci-dessus ou attends son prochain match.</span></div></div>` : `
  <div class="section"><h2>Dernier match · ${esc(mTeamName(last.m))} – ${esc(last.m.opponent || "")}</h2>
    <div class="muted" style="margin-top:-6px;font-size:13px">${esc(fmtDate(last.m.date))} · score ${last.st.T.us} – ${last.st.T.them} · <a href="#stats-${last.m.id}">stats du match</a></div>
    <div class="kpis">${lastBlock}</div></div>
  <div class="section"><div class="row" style="align-items:center"><h2>${selSeason() === "all" ? "Toutes les saisons" : "Saison " + selSeason().replace("-", "–")}</h2><div class="sp">${filterBar(false)}</div></div>
    <div class="kpis">${isGK ? `
      <div class="kpi"><div class="l">Matchs</div><div class="v num">${mj}</div></div>
      <div class="kpi"><div class="l">% d'arrêts</div><div class="v num">${fmtPct(pct(sum.sav, sum.cad))}</div><div class="d">${sum.sav} arrêts sur ${sum.cad} tirs cadrés</div></div>
      <div class="kpi"><div class="l">Arrêts / match</div><div class="v num">${(sum.sav / mj).toFixed(1)}</div><div class="d">${(sum.enc / mj).toFixed(1)} buts encaissés / match</div></div>
      <div class="kpi"><div class="l">Penaltys</div><div class="v num">${gk7c ? gk7s + "/" + gk7c : "–"}</div><div class="d">7 m arrêtés</div></div>` : `
      <div class="kpi"><div class="l">Matchs</div><div class="v num">${mj}</div></div>
      <div class="kpi"><div class="l">Buts</div><div class="v num">${sum.buts}</div><div class="d">${(sum.buts / mj).toFixed(1)} par match${sum.pts && sum.pts !== sum.buts ? ` · ${sum.pts} pts` : ""}${rank ? ` · ${rank === 1 ? "1er" : rank + "e"} buteur du club` : ""}</div></div>
      <div class="kpi"><div class="l">Réussite</div><div class="v num">${fmtPct(pct(sum.buts, sum.tirs))}</div><div class="d">${sum.buts} buts sur ${sum.tirs} tirs</div></div>
      <div class="kpi"><div class="l">Points</div><div class="v num">${sum.pts}</div><div class="d">au score de l'équipe</div></div>
      <div class="kpi"><div class="l">Penaltys</div><div class="v num">${sum.st ? sum.sb + "/" + sum.st : "–"}</div><div class="d">7 m marqués</div></div>
      <div class="kpi"><div class="l">Discipline</div><div class="v num">${sum.deux}<span style="font-size:18px"> × 2'</span></div><div class="d">${sum.jaune} jaune · ${sum.rouge} rouge</div></div>`}
    </div>
    ${!isGK && sum.tirs ? `<div class="cbox"><h3>Issue des tirs</h3>
      <div class="bar" style="height:18px">${[["buts","var(--us)"],["arret","var(--them)"],["cote","var(--miss)"],["rate","var(--neutral)"]].map(([k, c]) => sum[k] ? `<i style="flex:${sum[k]};background:${c}"></i>` : "").join("")}</div>
      <div class="legend"><span><i class="dot" style="background:var(--us)"></i>But ${sum.buts}</span><span><i class="dot" style="background:var(--them)"></i>Arrêté ${sum.arret}</span><span><i class="dot" style="background:var(--miss)"></i>À côté ${sum.cote}</span>${sum.rate ? `<span><i class="dot" style="background:var(--neutral)"></i>Manqué ${sum.rate}</span>` : ""}</div></div>` : ""}
    <div class="cgrid">
      ${chartBox("p-main", isGK ? "Arrêts et buts encaissés par match" : "Buts et tirs ratés par match", "Du plus ancien au plus récent")}
      ${chartBox("p-pct", isGK ? "% d'arrêts par match" : "Réussite au tir par match", "Pourcentage sur le match")}
      ${chartBox("p-min", isGK ? "Quand il arrête" : "Quand il marque", "Toute la saison, par tranche de dix minutes de jeu")}
    </div></div>
  <div class="section"><h2>Match par match</h2>
    <div class="tablewrap"><table><thead><tr><th>Match</th><th>Date</th><th>Score</th>${isGK ? "<th>Arrêts</th><th>Cadrés</th><th>%</th><th>Buts enc.</th>" : "<th>Buts</th><th>Tirs</th><th>%</th><th>Pts</th><th>7 m</th><th>2'</th>"}</tr></thead><tbody>
    ${rows.slice().reverse().map(r => `<tr><td class="name"><a href="#stats-${r.m.id}" style="color:inherit">${esc(r.m.opponent || "Match")}</a></td><td>${esc(fmtDate(r.m.date))}</td><td>${r.st.T.us} – ${r.st.T.them}</td>${isGK ? `<td>${r.G ? r.G.arrets : 0}</td><td>${r.G ? r.G.cadres : 0}</td><td>${fmtPct(r.G ? pct(r.G.arrets, r.G.cadres) : null)}</td><td>${r.G ? r.G.buts : 0}</td>` : `<td>${r.P ? r.P.buts : 0}</td><td>${r.P ? r.P.tirs : 0}</td><td>${fmtPct(r.P ? pct(r.P.buts, r.P.tirs) : null)}</td><td>${r.P ? r.P.pts : 0}</td><td>${r.P && r.P.st ? r.P.sb + "/" + r.P.st : "–"}</td><td>${r.P && r.P.deux ? r.P.deux : ""}</td>`}</tr>`).join("")}
    </tbody></table></div></div>`}`;
}
