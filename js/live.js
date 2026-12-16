/* HBCL · Saisie en direct (dont le mode derby) */
"use strict";
function viewLive(){
  const m = S.matches[S.route.id];
  if (!m) return `<div class="empty"><b>Match introuvable</b><a class="btn" href="#accueil">Retour aux matchs</a></div>`;
  const st = matchStats(m, S.events); const c = clockOf(m);
  const lineup = (m.lineup || []).map(id => ({id, ...pl(id)})).sort((a, b) => (a.gk ? 1 : 0) - (b.gk ? 1 : 0) || a.name.localeCompare(b.name, "fr"));
  const tab = S.ui.tab;
  let body = "";
  const tw = twinOf(m), st2 = tw ? matchStats(tw, S.events2 || []) : null;
  if (tab !== "journal" && tw){
    body = derbyBody(m, tw, st, st2);
  } else if (tab !== "journal"){
    const gks = matchGks(m);
    const field = lineup.filter(p => !gks.includes(p.id));
    const on = (m.gkOn && gks.includes(m.gkOn)) ? m.gkOn : (gks[0] || null);
    const gs = st.G[on || "_"] || {cadres:0, arrets:0, buts:0, cote:0};
    body = `<section class="gkbar" aria-label="Tirs adverses">
      <div class="gkbar-h"><span class="eyebrow">Défense · dans les buts</span>
        <span class="muted num" style="font-size:12px">${on ? `${gs.arrets}/${gs.cadres} · ${fmtPct(pct(gs.arrets, gs.cadres))}` : ""}</span></div>
      <div class="gkpick">${gks.map(id => `<button data-act="gk-on" data-id="${id}" aria-pressed="${id === on}">${esc(pl(id).name)}</button>`).join("")}
        <select class="possel gkadd" data-gkadd="1" aria-label="Mettre un joueur dans les buts"><option value="">${gks.length ? "+ Autre gardien…" : "⚠ Qui est dans les buts ?"}</option>${lineup.filter(p => !gks.includes(p.id)).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select></div>
      ${gks.length ? "" : `<div class="muted" style="font-size:12px;margin-top:4px">Aucun gardien convoqué : les buts encaissés et arrêts comptent quand même ; choisis qui est dans les buts pour les lui attribuer.</div>`}
      <label class="toggle" style="margin-top:8px;padding:6px 10px"><input type="checkbox" id="gk7" ${S.ui.gk7 ? "checked" : ""}> Penalty adverse (jet de 7 m)</label>
      <div class="gkpad">
        <button class="gk-save" data-act="gb" data-res="arret" >Arrêt</button>
        <button class="gk-goal" data-act="gb" data-res="but" >But enc.<small>${st.dbl ? "garçon +1" : "+1"}</small></button>
        ${st.dbl ? `<button class="gk-goal" data-act="gb" data-res="butF" >But enc.<small>${S.ui.gk7 ? "fille +1 (7 m)" : "fille +2"}</small></button>` : ""}
        <button class="gk-off" data-act="gb" data-res="cote" >À côté</button>
      </div>
    </section>
    <div class="eyebrow" style="margin-top:16px">Attaque · touche un joueur</div>
    ${field.length ? `<div class="pgrid" style="margin-top:8px">${field.map(p => {
      const s = st.P[p.id] || {tirs:0, buts:0, deux:0, jaune:0, rouge:0};
      const out = s.rouge > 0;
      return `<button class="pcard ${out ? "out" : ""}" data-act="open-sheet" data-id="${p.id}">
        <span class="excl" data-excl="${p.id}" hidden></span>
        <span class="nm"><span>${esc(p.name)}</span>${p.sex === "F" ? '<em class="chip f">F</em>' : ""}</span>
        <span class="big num">${s.buts}<small> / ${s.tirs} tirs</small></span>
        <span class="meta"><span>${fmtPct(pct(s.buts, s.tirs))}</span>${s.deux || s.jaune || s.rouge ? `<span class="cards">${'<i style="background:var(--neutral)" title="2 min"></i>'.repeat(s.deux)}${'<i style="background:var(--brand)" title="jaune"></i>'.repeat(s.jaune)}${'<i style="background:var(--miss)" title="rouge"></i>'.repeat(s.rouge)}</span>` : ""}</span>
      </button>`; }).join("")}</div>` :
      `<div class="empty" style="margin-top:14px"><b>Aucun joueur de champ dans la feuille de match</b><a class="btn" href="#edit-${m.id}">Cocher les présents</a></div>`}
    <p class="muted" style="font-size:12px;margin-top:10px">Sanction ou tir d'un gardien : touche son nom quand il est déjà sélectionné.</p>`;
  } else {
    const evs = tw ? [...S.events, ...(S.events2 || [])].filter(e => !e.mirror).sort(evSort).reverse() : [...S.events].reverse();
    body = evs.length ? `<div class="log">${evs.map(e => `<div class="log-row"><div class="mn num">${e.min}'<small>${halfName(e.half)}</small></div>
      <div>${tw && e.kind !== "tm" ? `<span class="chip team" style="font-size:11px;padding:1px 7px">${esc(mTeamName(S.matches[e.matchId] || m))}</span> ` : ""}${evText(e)}</div>
      <button class="btn small ${S.ui.confirm === "ev-" + e.id ? "danger" : ""}" data-act="del-ev" data-id="${e.id}">${S.ui.confirm === "ev-" + e.id ? "Confirmer" : "Supprimer"}</button></div>`).join("")}</div>` :
      `<div class="empty" style="margin-top:14px">Le journal liste chaque action saisie, la plus récente en haut. Tu pourras y corriger une erreur.</div>`;
  }
  const done = m.status === "done";
  return `<div class="board">
    <div class="board-score">
      <div class="board-team">${esc(mTeamName(m))}<small>${st.T.goals} buts${st.dbl ? ` · ${st.gF} de filles` : ""}</small></div>
      <div class="digits num" aria-label="Score">${st.T.us}<i>:</i>${st.T.them}</div>
      <div class="board-team">${esc(m.opponent || "Adversaire")}<small>${st2 ? `${st2.T.goals} buts${st2.dbl ? ` · ${st2.gF} de filles` : ""}` : st.T.faced ? st.T.saves + " arrêts" : "–"}</small></div>
    </div>
    <div class="board-clock">
      <span class="half">${halfName(c.half || 1)}</span>
      <span class="clock num" data-clock>${mmss(elapsed(m))}</span>
      <button class="bbtn ${c.running ? "" : "go"}" data-act="clock-toggle">${c.running ? "Pause" : (c.base ? "Reprendre" : "Démarrer")}</button>
      <button class="bbtn" data-act="clock-adj" data-d="-60" aria-label="Reculer d'une minute">−1'</button>
      <button class="bbtn" data-act="clock-adj" data-d="60" aria-label="Avancer d'une minute">+1'</button>
      ${(c.half || 1) === 1 ? `<button class="bbtn" data-act="half" data-h="2">Mi-temps</button>` : `<button class="bbtn" data-act="half" data-h="1">↩ 1re MT</button>`}
    </div>
    <div class="board-tmo">${["us","them"].map(side => { const k = tmoCount(S.events, side, c.half || 1); const off = done || k.all >= 3 || k.half >= 2;
      return `<button class="bbtn" data-act="tmo" data-side="${side}" ${off ? "disabled" : ""}>Temps mort ${esc(side === "us" ? mTeamName(m) : (m.opponent || "adv."))} <b class="num">${k.all}/3</b></button>`; }).join("")}</div>
    ${tmoActive(m) ? `<div class="tmrun"><span>⏸ Temps mort <b>${esc(tmoSideName(m, m.tmo.side))}</b></span><b class="num" data-tmo>${tmoText(tmoLeft(m))}</b><button class="bbtn go" data-act="tmo-end">Reprise du jeu</button></div>` : ""}
  </div>
  ${done ? postMatchBox(m, "Match terminé") : ""}
  <div class="row" style="margin-top:12px">
    <span class="muted" style="font-size:13px">Minute de saisie : <b style="color:var(--ink)" data-min>${curMin(m)}'</b> · ${halfName(c.half || 1)}</span>
    <a class="btn small sp" href="#stats-${m.id}">Stats</a>
    <a class="btn small" href="#edit-${m.id}">Réglages</a>
    ${done ? `<button class="btn small" data-act="reopen">Rouvrir</button>` : `<button class="btn small dark" data-act="finish">Fin du match</button>`}
  </div>
  ${regieBar(m)}
  <div class="tabs" role="tablist">
    ${[["joueurs","Saisie"],["journal",`Journal · ${tw ? [...S.events, ...(S.events2 || [])].filter(e => !e.mirror).length : S.events.length}`]].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-act="tab" data-tab="${k}">${l}</button>`).join("")}
  </div>
  ${body}`;
}
function derbyCol(x, st){
  const gks = matchGks(x), on = gkOnOf(x);
  const lineup = (x.lineup || []).map(id => ({id, ...pl(id)})).filter(p => !gks.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const gs = st.G[on || "_"] || {cadres:0, arrets:0};
  return `<section class="dcol t-${x.team}">
    <div class="dhead"><b>${esc(mTeamName(x))}</b><span class="num">${st.T.us}</span></div>
    <div class="dgk"><span class="eyebrow">Gardien</span>${gks.length ? gks.map(id => `<button data-act="gk-on" data-mid="${x.id}" data-id="${id}" aria-pressed="${id === on}">${esc(pl(id).name)}</button>`).join("") : `<a class="muted" href="#edit-${x.id}" style="font-size:12px">⚠ aucun gardien : convocation</a>`}
      ${on ? `<small class="muted num">${gs.arrets}/${gs.cadres} arrêts</small>` : ""}</div>
    ${lineup.length ? `<div class="dgrid">${lineup.map(p => { const s = st.P[p.id] || {tirs:0, buts:0, deux:0, jaune:0, rouge:0};
      return `<button class="pcard dp ${s.rouge > 0 ? "out" : ""}" data-act="open-sheet" data-mid="${x.id}" data-id="${p.id}"><span class="excl" data-excl="${p.id}" hidden></span>
        <span class="nm"><span>${esc(p.name)}</span>${p.sex === "F" ? '<em class="chip f">F</em>' : ""}</span>
        <span class="big num">${s.buts}<small>/${s.tirs}</small>${s.deux || s.jaune || s.rouge ? `<span class="cards">${'<i style="background:var(--neutral)"></i>'.repeat(s.deux)}${'<i style="background:var(--brand)"></i>'.repeat(s.jaune)}${'<i style="background:var(--miss)"></i>'.repeat(s.rouge)}</span>` : ""}</span></button>`; }).join("")}</div>`
      : `<div class="empty" style="padding:12px"><span>Personne de convoqué</span><a class="btn small" href="#edit-${x.id}">Convocation</a></div>`}
  </section>`;
}
function derbyBody(m, tw, st, st2){
  return `<div class="derbyhint">🔥 <b>Derby</b> : touche le joueur qui tire, dans sa colonne. Le but encaissé ou l'arrêt est compté tout seul au gardien d'en face.</div>
  <div class="derbycols">${derbyCol(m, st)}${derbyCol(tw, st2)}</div>
  <p class="muted" style="font-size:12px;margin-top:10px">Sanction ou tir d'un gardien : touche son nom quand il est déjà sélectionné.</p>`;
}
function evText(e){
  const n = e.pid ? esc(pl(e.pid).name) : "Gardien non précisé";
  if (e.kind === "tir") return `<b>${RES_LABEL[e.res] || e.res}</b> · ${n}${e.seven ? ' <span class="chip">7 m</span>' : ""}`;
  if (e.kind === "gb") return `<b>${GB_LABEL[e.res]}</b> · ${n}${e.seven ? ' <span class="chip">7 m</span>' : ""}`;
  if (e.kind === "tm"){ const m = S.matches[e.matchId] || {}; return `<b>Temps mort</b> · ${esc(tmoSideName(m, e.res))}`; }
  return `<b>${SANC_LABEL[e.res]}</b> · ${n}`;
}

function renderLayer(){
  const L = $("#layer"); const sh = S.ui.sheet;
  if (S.ui.shareSheet && typeof shareSheetHtml === "function"){ L.innerHTML = shareSheetHtml() + toastHtml(); return; }
  if (S.ui.calSheet && typeof calSheetHtml === "function"){ L.innerHTML = calSheetHtml() + toastHtml(); return; }
  if (!sh || S.route.view !== "live"){ L.innerHTML = toastHtml(); return; }
  const m = S.matches[S.route.id]; const p = pl(sh.pid); const c = clockOf(m);
  L.innerHTML = `<div class="scrim" data-act="close-sheet"><div class="sheet" role="dialog" aria-label="Action pour ${esc(p.name)}" data-stop>
    <div class="sheet-h"><b>${esc(p.name)}</b>${sh.mid && twinOf(S.matches[sh.mid]) ? `<span class="chip team">${esc(mTeamName(S.matches[sh.mid]))}</span>` : ""}${p.sex === "F" && m.femaleDouble !== false ? '<span class="chip f">But ×2</span>' : ""}<span class="sp muted num" data-min>${curMin(m)}' · ${halfName(c.half || 1)}</span></div>
    <label class="toggle"><input type="checkbox" id="seven" ${S.ui.seven ? "checked" : ""}> Penalty (jet de 7 m)</label>
    <div class="act">
      <button class="goal" data-act="shot" data-res="but">But<small>${p.sex === "F" && m.femaleDouble !== false ? "+2 au score · +1 sur 7 m" : "+1 au score"}</small></button>
      <button data-act="shot" data-res="arret">Arrêté<small>par le gardien adverse</small></button>
      <button data-act="shot" data-res="cote">À côté<small>ou sur le poteau</small></button>
    </div>
    <h3>Sanction</h3>
    <div class="act three">
      <button data-act="sanc" data-res="deux">2 min</button>
      <button data-act="sanc" data-res="jaune">Jaune</button>
      <button data-act="sanc" data-res="rouge">Rouge</button>
    </div>
    <button class="btn" data-act="close-sheet">Fermer</button>
  </div></div>` + toastHtml();
}
let toastState = null, toastTimer = null;
