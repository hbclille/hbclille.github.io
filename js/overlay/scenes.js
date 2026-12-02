/* HBCL overlay · Écrans : attente, avant-match, score, mi-temps, temps mort, stats, fin de match */
"use strict";
function derbyCol(m, a, b, n){
  const side = (nm, x) => `<div class="l">🔥 ${esc(nm)}</div>${x.top.slice(0, n).map(y => `<div class="r"><span>${esc(y.name)}</span><b>${ptsLab(y)}</b></div>`).join("") || '<div class="r"><span>–</span></div>'}${x.gk[0] ? `<div class="r"><span>🧤 ${esc(x.gk[0].name)}</span><em>${pct(x.gk[0].arrets, x.gk[0].cadres)}</em><b>${x.gk[0].arrets}</b></div>` : ""}`;
  return side(teamName(m), a) + side(teamName(matches[twinId] || {}), b);
}
function sceneOf(m){
  const f = q.get("scene"); if (f && f !== "auto") return f;
  if (!m) return "none";
  if (m.scene && m.scene !== "auto") return m.scene;
  if (m.status !== "done" && m.tmo && m.tmo.at && Date.now() - m.tmo.at < 62000) return "tmo";
  if (m.status === "done") return q.get("end") === "0" ? "live" : "post";
  const c = clockOf(m);
  if (!c.running && (c.half || 1) === 1 && !(c.base > 0) && !evs.length) return "pre";
  if (!c.running && (((c.half || 1) === 1 && c.base >= H(m) * 60 - 1) || (c.half === 2 && !(c.base > 0)))) return "half";
  return "live";
}
function isDerby(m){
  const o = normTxt(m.opponent); if (!o || !m.team) return false;
  const oth = m.team === "vaselille" ? "lillicoptere" : "vaselille", s = cfg[season(m)] || {};
  return [DEF[oth], s[oth], oth === "lillicoptere" ? "helicoptere" : "vaselille", oth === "lillicoptere" ? "lille2" : "lille1"].map(normTxt).filter(x => x.length > 3).some(n => o.includes(n) || (n.includes(o) && o.length > 5));
}
function vsBlock(m, mid){
  return `${isDerby(m) ? '<div class="derbytag">🔥 Derby lillois 🔥</div>' : ""}<div class="vs"><div class="t">${crest}<span>${esc(teamName(m))}</span></div><div class="mid ${mid ? "" : "v"}">${mid || "VS"}</div><div class="t"><span>${esc(m.opponent || "Adversaire")}</span>${oppCrest(m)}</div></div>`;
}
/* fenêtre centrale (transparente) : laisse voir le milieu de l'image de la caméra, là où se joue le match */
const WIN = {x:400, y:236, w:1120, h:630};
const winStyle = () => `left:${WIN.x}px;top:${WIN.y}px;width:${WIN.w}px;height:${WIN.h}px`;
const maskSvg = () => `<svg class="mask" viewBox="0 0 1920 1080"><path fill="#111" fill-rule="evenodd" d="M0 0H1920V1080H0Z M${WIN.x} ${WIN.y}h${WIN.w}v${WIN.h}h-${WIN.w}Z"/></svg>`;
const tilesHtml = a => [
  `<div class="tile"><small>Réussite au tir</small><b>${pct(a.buts, a.tirs)}</b><em>${a.buts} buts / ${a.tirs} tirs</em></div>`,
  `<div class="tile"><small>Arrêts</small><b>${pct(a.arrets, a.cadres)}</b><em>${a.arrets} sur ${a.cadres} cadrés</em></div>`,
  `<div class="tile"><small>Jets de 7 m</small><b>${a.sevB}/${a.sev}</b><em>${pct(a.sevB, a.sev)}</em></div>`,
  `<div class="tile"><small>Exclusions</small><b>${a.deux}</b><em>${a.cartons} carton${a.cartons > 1 ? "s" : ""}</em></div>`,
  `<div class="tile"><small>Buts encaissés</small><b>${a.cadres - a.arrets}</b><em>${a.them} points adverses</em></div>`];
function renderScene(m){
  const sc = sceneOf(m), card = $("card"), w = $("wait"), r = $("recap");
  const show = (el, on) => el.classList.toggle("on", on);
  // bandeau score : visible en direct, mi-temps, fin
  $("wrap").style.display = ["live", "half"].includes(sc) ? "" : "none";
  show($("end"), false);
  if (!m){ show(card, false); show(r, false); show($("fin"), false); show($("waitbg"), sc === "wait");
    if (sc === "wait"){ w.innerHTML = `<div class="in">${crest.replace("<img", '<img class="bigcrest"')}<div class="ttl">Handball Club de Lille</div><div class="msg">${esc(q.get("msg") || "Le direct commence bientôt")}</div><div class="dots"><i></i><i></i><i></i></div></div><div class="bar"></div>`; show(w, true); } else show(w, false);
    return; }
  const s = m.score || {us:0, them:0}, started = evs.length || (m.clock && (m.clock.base || m.clock.running));
  // écran d'attente
  if (sc === "wait"){
    const msg = q.get("msg") || m.waitMsg || (m.status === "done" ? "Merci d'avoir suivi le match !" : started ? "Le direct reprend dans un instant" : "Le match commence bientôt");
    const key = [sc, s.us, s.them, msg, m.opponent, m.date].join("|");
    if (w.dataset.k !== key){ w.dataset.k = key;
      w.innerHTML = `<div class="in"><div class="ttl">${started ? (m.status === "done" ? "Score final" : "Score en cours") : esc(fmtDate(m.date)) + (m.time ? " · " + esc(m.time.replace(":", "h")) : "")}</div>
        ${vsBlock(m, started ? `${s.us} – ${s.them}` : "")}
        <div class="msg">${esc(msg)}</div><div class="dots"><i></i><i></i><i></i></div></div><div class="bar"></div>`; }
  }
  show(w, sc === "wait");
  // cartes du bas
  let html = "";
  if (sc === "pre"){
    const conv = m.compo ? [...new Set(Object.values(m.compo).flat())] : (m.lineup || []);
    const refs = m.place === "Domicile" ? (m.refs || []).filter(Boolean) : [];
    html = `<div class="hd"><span>Avant-match</span><span>${esc(fmtDate(m.date))}</span></div>${vsBlock(m, "")}
      <div class="info">${m.time ? `<span>Coup d'envoi <b>${esc(m.time.replace(":", "h"))}</b></span>` : ""}${m.place ? `<span>${esc(m.place)}</span>` : ""}${refs.length ? `<span>Arbitres : <b>${refs.map(esc).join(" · ")}</b></span>` : ""}</div>
      ${conv.length ? `<div class="names"><small>Les convoqués</small>${conv.map(id => esc((players[id] || {}).name || "")).filter(Boolean).join(" · ")}</div>` : ""}`;
  } else if (sc === "half"){
    const a = stats(m, 1);
    html = `<div class="hd"><span>Mi-temps</span><span>${twinId ? (a.us === a.them ? "Égalité" : `${esc(a.us > a.them ? teamName(m) : teamName(matches[twinId] || {}))} mène`) : a.us > a.them ? "On mène" : a.us < a.them ? "On est menés" : "Égalité"}</span></div>${vsBlock(m, `${a.us} – ${a.them}`)}
      <div class="kv"><div><small>Réussite au tir</small><b>${pct(a.buts, a.tirs)}</b></div><div><small>Arrêts</small><b>${a.arrets}</b> <span style="opacity:.6">${pct(a.arrets, a.cadres)}</span></div>
      <div><small>Meilleur buteur</small><b style="font-size:26px">${a.top[0] ? esc(a.top[0].name) + " · " + ptsLab(a.top[0]) : "–"}</b></div><div><small>Exclusions</small><b>${a.deux}</b></div></div>`;
  }
  if (card.dataset.k !== html){ card.dataset.k = html; card.innerHTML = html; }
  show(card, !!html);
  // écran de fin plein écran : stats autour d'une grande fenêtre centrale qui laisse voir le milieu de l'image (le terrain)
  const fin = $("fin");
  if (sc === "post"){
    const a = stats(m), h1 = stats(m, 1);
    const res = twinId ? (s.us === s.them ? "Match nul" : `Victoire ${s.us > s.them ? teamName(m) : teamName(matches[twinId] || {})}`) : s.us > s.them ? "Victoire" : s.us < s.them ? "Défaite" : "Match nul";
    const key = JSON.stringify([s, a.us, a.tirs, a.cadres, a.deux, Object.keys(players).length, evs2.length]);
    if (fin.dataset.k !== key){ fin.dataset.k = key;
      fin.innerHTML = maskSvg() + `<div class="win" style="${winStyle()}"><span>● Le terrain</span></div>
      <div class="hdr">${crest}<div><div class="tt">Fin du match · ${esc(fmtDate(m.date))}</div><h1>${esc(teamName(m))} – ${esc(m.opponent || "")}</h1></div>
        <div class="res"><b>${s.us} – ${s.them}</b><em><span class="chip">${res}</span>Mi-temps ${h1.us} – ${h1.them}</em></div></div>
      <div class="colL">${tilesHtml(a).slice(0, 4).join("")}</div>
      <div class="colR">${twinId ? derbyCol(m, a, stats(matches[twinId] || {}, 0, evs2), 3) : `<div class="l">Meilleurs buteurs</div>${a.top.slice(0, 3).map((x, i) => `<div class="r"><span>${["🥇","🥈","🥉"][i]} ${esc(x.name)}</span><b>${ptsLab(x)}</b></div>`).join("") || "–"}
        ${a.gk[0] ? `<div class="l">Gardien</div><div class="r"><span>🧤 ${esc(a.gk[0].name)}</span><b>${a.gk[0].arrets}</b></div><div class="sub">${pct(a.gk[0].arrets, a.gk[0].cadres)} des tirs cadrés</div>` : ""}`}</div>
      <div class="foot">Merci d'avoir suivi le match ! <span>Débrief et stats complètes sur le site du club.</span></div>`; }
  }
  show(fin, sc === "post");
  show($("waitbg"), sc === "wait");
  // résumé plein écran
  const band = (sc === "tmo" || sc === "recap") && m.status !== "done" && m.tmo && m.tmo.at && Date.now() - m.tmo.at < 80000;
  $("tband").classList.toggle("on", !!band); r.classList.toggle("withband", !!band);
  if (sc === "recap" || sc === "tmo"){
    const a = stats(m), h1 = stats(m, 1), done = m.status === "done";
    const n = 2 * H(m), mx = Math.max(5, ...a.cum.map(x => Math.max(x.us, x.them)));
    const X = t => 10 + (1100 * t / n), Y = v => 140 - 130 * v / mx;
    const path = k => "M" + [{t:0, us:0, them:0}, ...a.cum].map(p => `${X(p.t).toFixed(1)},${Y(p[k]).toFixed(1)}`).join("L");
    const key = JSON.stringify([s, a.us, a.them, a.tirs, a.cadres, a.deux, done, Object.keys(players).length, evs2.length]);
    if (r.dataset.k !== key){ r.dataset.k = key;
      r.innerHTML = maskSvg() + `<div class="win" style="${winStyle()}"><span>● ${done ? "Le terrain" : "En direct"}</span></div>
      <div class="hdr">${crest}<div><div class="tt">${done ? "Résumé du match" : "Le match en chiffres"} · ${esc(fmtDate(m.date))}</div><h1>${esc(teamName(m))} – ${esc(m.opponent || "")}</h1></div>
        <div class="res"><b>${s.us} – ${s.them}</b><em>Mi-temps ${h1.us} – ${h1.them}</em></div></div>
      <div class="colL">${tilesHtml(a).join("")}</div>
      <div class="colR">${twinId ? derbyCol(m, a, stats(matches[twinId] || {}, 0, evs2), 3) : `<div class="l">Buteurs</div>${a.top.slice(0, 5).map(x => `<div class="r"><span>${esc(x.name)}</span><em>${x.tirs} tirs</em><b>${x.buts}</b></div>`).join("") || "–"}
        <div class="l">Gardiens</div>${a.gk.slice(0, 2).map(x => `<div class="r"><span>${esc(x.name)}</span><em>${pct(x.arrets, x.cadres)}</em><b>${x.arrets}</b></div>`).join("") || "–"}`}</div>
      <div class="foot chart"><span class="l">Évolution du score</span><svg viewBox="0 0 1120 150" preserveAspectRatio="none"><line x1="${X(H(m))}" y1="0" x2="${X(H(m))}" y2="140" stroke="#555" stroke-dasharray="6 6"/><path d="${path("them")}" fill="none" stroke="#888" stroke-width="4"/><path d="${path("us")}" fill="none" stroke="#F5C400" stroke-width="5"/></svg></div>`; }
  }
  show(r, sc === "recap" || sc === "tmo");
}
