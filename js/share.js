/* HBCL · Lot « partage » : visuels au format story (1080×1920) dessinés dans le navigateur,
   prêts à poster sur Instagram ou WhatsApp : le résultat d'un match, les stats de saison d'un joueur. */
"use strict";

const SW = 1080, SH = 1920;
const TEAM_COL = {vaselille:["#1E2A44", "#0B0F1A", "#7FB2F0"], lillicoptere:["#F5C400", "#C79A00", "#16150F"]};
const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const DISPLAY = '"Big Shoulders Display", "Arial Narrow", Impact, sans-serif', BODY = 'Inter, "Segoe UI", Roboto, sans-serif';

function canvasBase(team){
  const c = document.createElement("canvas"); c.width = SW; c.height = SH;
  const x = c.getContext("2d"), [a, b] = TEAM_COL[team] || ["#2a2610", "#0f0f0d"];
  const g = x.createLinearGradient(0, 0, SW * .4, SH); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, SW, SH);
  // rayures de fond, façon maillot
  x.save(); x.globalAlpha = .06; x.fillStyle = "#fff"; for (let i = -SH; i < SW; i += 90){ x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 40, 0); x.lineTo(i + 40 + SH * .6, SH); x.lineTo(i + SH * .6, SH); x.fill(); } x.restore();
  return {c, x};
}
const inkOf = team => team === "lillicoptere" ? "#16150F" : "#F5F1DF";
const accentOf = team => team === "lillicoptere" ? "#16150F" : "#F5C400";
function txt(x, s, X, Y, size, opt = {}){
  x.font = `${opt.w || 800} ${size}px ${opt.f || BODY}`; x.textAlign = opt.a || "center"; x.fillStyle = opt.c || "#fff";
  let t = String(s); if (opt.max) while (x.measureText(t).width > opt.max && t.length > 3) t = t.slice(0, -2) + "…";
  x.fillText(t, X, Y);
}
async function finish(c, name){ return finishMany([{c, name}]); }
/* une ou plusieurs images : partage natif du téléphone (WhatsApp, Instagram…), sinon téléchargement */
async function finishMany(list){
  const files = [];
  for (const {c, name} of list){ const blob = await new Promise(r => c.toBlob(r, "image/png")); files.push(new File([blob], name, {type:"image/png"})); }
  if (navigator.canShare && navigator.canShare({files})){ try { await navigator.share({files, title:"HBCL"}); return; } catch(e){ if (e.name === "AbortError") return; } }
  files.forEach((f, i) => setTimeout(() => { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }, i * 400));
  toast(files.length > 1 ? `📸 ${files.length} images téléchargées : prêtes à poster en story` : "📸 Image téléchargée : prête à poster en story");
}

/* ---- résultat d'un match : which = "visuel" (défaut), "stats" ou "deux" ---- */
async function shareResult(m, evs, which){
  await document.fonts.ready;
  const list = [];
  if (which !== "stats") list.push(await resultCanvas(m, evs));
  if (which === "stats" || which === "deux") list.push(await statsCanvas(m, evs));
  await finishMany(list);
}
async function resultCanvas(m, evs){
  await document.fonts.ready;
  const st = matchStats(m, evs), us = st.T.us, them = st.T.them, team = m.team, ink = inkOf(team), acc = accentOf(team);
  const {c, x} = canvasBase(team), logo = await loadImg("img/hbcl.png");
  // la photo du match la plus réagie de la galerie sert de fond
  const best = typeof photosReady === "function" && await photosReady() ? (matchPhotos(m)[0] || archivePick(m.id)) : null;
  const ink2 = best && await photoBackdrop(x, best, team) ? "#F5F1DF" : null;
  if (ink2) return shareResultOn(c, x, m, evs, logo, best);
  if (logo) x.drawImage(logo, SW / 2 - 110, 120, 220, 220);
  const res = m.derby ? "DERBY" : us > them ? "VICTOIRE" : us < them ? "DÉFAITE" : "MATCH NUL";
  txt(x, fmtDate(m.date) + (m.time ? " · " + hh(m.time) : ""), SW / 2, 420, 40, {c:ink, w:600});
  txt(x, res, SW / 2, 560, 150, {f:DISPLAY, w:900, c:acc});
  txt(x, mTeamName(m).toUpperCase(), SW / 2, 700, 72, {f:DISPLAY, w:900, c:ink, max:960});
  txt(x, `${us} – ${them}`, SW / 2, 960, 260, {f:DISPLAY, w:900, c:ink});
  txt(x, (m.opponent || "").toUpperCase(), SW / 2, 1080, 72, {f:DISPLAY, w:900, c:ink, max:960});
  // buteurs
  const top = Object.entries(st.P).filter(([, p]) => p.buts).sort((a, b) => byPts(a[1], b[1])).slice(0, 4);
  let y = 1220;
  if (top.length){ txt(x, "BUTEURS", SW / 2, y, 34, {c:ink, w:700}); y += 70;
    for (const [pid, p] of top){ txt(x, `${pl(pid).name}  ·  ${butsPts(p)}`, SW / 2, y, 50, {c:ink, w:700, max:900}); y += 68; } }
  // trophées du match (MVP, meilleur gardien), même si le lot gamification n'est pas encore sorti
  const aw = matchAwards(m, evs); y += 20;
  const line = [aw.mvp ? `⭐ MVP : ${pl(aw.mvp.pid).name}` : "", aw.gk ? `🧤 ${pl(aw.gk.pid).name} : ${st.G[aw.gk.pid].arrets} arrêts` : ""].filter(Boolean);
  for (const l of line){ x.save(); x.fillStyle = "rgba(0,0,0,.22)"; x.beginPath(); x.roundRect(110, y - 54, SW - 220, 80, 40); x.fill(); x.restore(); txt(x, l, SW / 2, y, 44, {c:"#fff", w:800, max:820}); y += 105; }
  txt(x, "Handball Club de Lille · " + PUBLIC_HOST, SW / 2, SH - 90, 34, {c:ink, w:600});
  return {c, name:`HBCL-${m.date}-${normTxt(m.opponent || "match")}.png`};
}

/* même visuel, posé sur une photo du match : texte clair, crédit du photographe */
async function shareResultOn(c, x, m, evs, logo, ph){
  const st = matchStats(m, evs), us = st.T.us, them = st.T.them, ink = "#F5F1DF", acc = "#F5C400";
  x.save(); x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 18;
  if (logo) x.drawImage(logo, SW / 2 - 90, 110, 180, 180);
  const res = m.derby ? "DERBY" : us > them ? "VICTOIRE" : us < them ? "DÉFAITE" : "MATCH NUL";
  txt(x, fmtDate(m.date) + (m.time ? " · " + hh(m.time) : ""), SW / 2, 370, 40, {c:ink, w:600});
  txt(x, res, SW / 2, 1080, 150, {f:DISPLAY, w:900, c:acc});
  txt(x, mTeamName(m).toUpperCase(), SW / 2, 1210, 68, {f:DISPLAY, w:900, c:ink, max:960});
  txt(x, `${us} – ${them}`, SW / 2, 1450, 240, {f:DISPLAY, w:900, c:ink});
  txt(x, (m.opponent || "").toUpperCase(), SW / 2, 1560, 68, {f:DISPLAY, w:900, c:ink, max:960});
  const top = Object.entries(st.P).filter(([, p]) => p.buts).sort((a, b) => byPts(a[1], b[1])).slice(0, 3);
  if (top.length) txt(x, top.map(([pid, p]) => `${pl(pid).name} ${ptsLab(p)}`).join("  ·  "), SW / 2, 1680, 40, {c:ink, w:700, max:980});
  txt(x, `📷 ${ph.by || ""}  ·  Handball Club de Lille · ${PUBLIC_HOST}`, SW / 2, SH - 90, 32, {c:ink, w:600, max:980});
  x.restore();
  return {c, name:`HBCL-${m.date}-${normTxt(m.opponent || "match")}.png`};
}

/* ---- stats résumées du match (lot « statsvisu ») : score, mi-temps, 4 chiffres clés, tableau des buteurs, gardiens ---- */
async function statsCanvas(m, evs){
  const st = matchStats(m, evs), T = st.T, team = m.team, ink = inkOf(team), acc = accentOf(team);
  const {c, x} = canvasBase(team), logo = await loadImg("img/hbcl.png");
  const box = (X, Y, W, H, a = .16) => { x.save(); x.fillStyle = `rgba(0,0,0,${a})`; x.beginPath(); x.roundRect(X, Y, W, H, 28); x.fill(); x.restore(); };
  const pct = (a, b) => b ? Math.round(100 * a / b) + " %" : "–";
  if (logo) x.drawImage(logo, 80, 80, 130, 130);
  txt(x, "LES STATS DU MATCH", 240, 140, 58, {f:DISPLAY, w:900, c:acc, a:"left"});
  txt(x, fmtDate(m.date) + (m.place ? " · " + m.place : ""), 240, 192, 34, {c:ink, w:600, a:"left", max:760});
  // score
  txt(x, mTeamName(m).toUpperCase(), SW / 2, 330, 56, {f:DISPLAY, w:900, c:ink, max:960});
  txt(x, `${T.us} – ${T.them}`, SW / 2, 540, 210, {f:DISPLAY, w:900, c:ink});
  txt(x, (m.opponent || "").toUpperCase(), SW / 2, 630, 56, {f:DISPLAY, w:900, c:ink, max:960});
  const mt = st.cum[st.H - 1]; if (mt) txt(x, `Mi-temps : ${mt.us} – ${mt.them}`, SW / 2, 700, 38, {c:ink, w:700});
  // 4 chiffres clés
  const sevT = Object.values(st.P).reduce((s, p) => s + p.st, 0), sevB = Object.values(st.P).reduce((s, p) => s + p.sb, 0);
  const deux = Object.values(st.P).reduce((s, p) => s + (p.deux || 0), 0);
  const tiles = [
    ["RÉUSSITE AU TIR", pct(T.goals, T.shots), `${T.goals} buts sur ${T.shots} tirs`],
    ["ARRÊTS", pct(T.saves, T.faced), `${T.saves} arrêts sur ${T.faced} tirs cadrés`],
    st.dbl && st.gF ? ["BUTS DE FILLES", String(st.gF), `soit ${st.gF * 2} pts au score`] : ["JETS DE 7 M", sevT ? `${sevB}/${sevT}` : "–", sevT ? "jets de 7 m marqués" : "aucun jet de 7 m"],
    st.dbl && st.gF ? ["JETS DE 7 M", sevT ? `${sevB}/${sevT}` : "–", sevT ? "jets de 7 m marqués" : "aucun jet de 7 m"] : ["EXCLUSIONS", String(deux), deux > 1 ? "exclusions de 2 min" : "exclusion de 2 min"]];
  tiles.forEach(([lab, big, small], i) => { const X = 70 + (i % 2) * 480, Y = 760 + Math.floor(i / 2) * 250; box(X, Y, 460, 230);
    txt(x, lab, X + 230, Y + 56, 30, {c:ink, w:700}); txt(x, big, X + 230, Y + 156, 96, {f:DISPLAY, w:900, c:acc === ink ? ink : acc}); txt(x, small, X + 230, Y + 205, 28, {c:ink, w:600, max:420}); });
  // tableau des buteurs
  let y = 1310; const rows = Object.entries(st.P).filter(([, p]) => p.tirs).sort((a, b) => byPts(a[1], b[1])).slice(0, 6);
  if (rows.length){ box(70, y - 10, SW - 140, 80 + rows.length * 62);
    txt(x, "JOUEUR", 110, y + 42, 26, {c:ink, w:700, a:"left"}); txt(x, "BUTS / TIRS", 760, y + 42, 26, {c:ink, w:700}); txt(x, "PTS", 940, y + 42, 26, {c:ink, w:700}); y += 100;
    for (const [pid, p] of rows){ txt(x, pl(pid).name, 110, y, 40, {c:ink, w:700, a:"left", max:540}); txt(x, `${p.buts} / ${p.tirs}`, 760, y, 40, {c:ink, w:800}); txt(x, String(p.pts || p.buts), 940, y, 40, {c:ink, w:900}); y += 62; }
    y += 40; }
  // gardiens + MVP
  const gks = Object.entries(st.G).filter(([pid, g]) => pid !== "_" && g.cadres).map(([pid, g]) => `🧤 ${pl(pid).name} ${g.arrets}/${g.cadres} (${pct(g.arrets, g.cadres)})`);
  const aw = matchAwards(m, evs);
  const lines = [...gks, aw.mvp ? `⭐ MVP : ${pl(aw.mvp.pid).name}` : ""].filter(Boolean).slice(0, 3);
  for (const l of lines){ if (y > SH - 170) break; txt(x, l, SW / 2, y, 40, {c:ink, w:800, max:940}); y += 62; }
  txt(x, "Handball Club de Lille · " + PUBLIC_HOST, SW / 2, SH - 80, 32, {c:ink, w:600});
  return {c, name:`HBCL-${m.date}-${normTxt(m.opponent || "match")}-stats.png`};
}
/* le choix au clic sur « Partager le résultat » */
function shareSheetHtml(){
  const m = S.matches[S.ui.shareSheet]; if (!m) return "";
  const it = (ic, label, sub, w) => `<button class="calopt" data-act="share-pick" data-w="${w}" data-id="${m.id}"><span class="calic">${ic}</span><span><b>${label}</b><small>${sub}</small></span></button>`;
  return `<div class="scrim" data-act="close-sheet"><div class="sheet" role="dialog" aria-label="Partager le résultat" data-stop>
    <div class="sheet-h"><b>📸 Partager le résultat</b></div>
    <p class="muted" style="margin:6px 0 12px">${esc(mTeamName(m))} – ${esc(m.opponent || "")}. Format story, prêt pour WhatsApp ou Instagram.</p>
    <div class="calopts">${it("🖼️", "Le visuel du résultat", "score, buteurs, MVP (avec la photo du match s'il y en a une)", "visuel")}
      ${it("📊", "Les stats résumées", "tirs, arrêts, 7 m, tableau des buteurs, gardiens", "stats")}
      ${it("✨", "Les deux d'un coup", "deux images à poster ensemble", "deux")}</div>
    <button class="btn" style="width:100%;margin-top:12px" data-act="close-sheet">Annuler</button></div></div>`;
}

/* ---- stats de la saison d'un joueur ---- */
async function sharePlayer(pid){
  await document.fonts.ready;
  // pas d'équipe connue : couleurs du club (plus de Lill'icoptère par défaut)
  const p = pl(pid), tid = teamIdByName(p.team) || null, ink = inkOf(tid), acc = accentOf(tid);
  const gone = typeof feat === "function" && feat("anciens") && p.active === false, hof = typeof hofOf === "function" && feat("halloffame") ? hofOf(pid) : null;
  const {c, x} = canvasBase(tid), photo = await loadImg(p.photo), logo = await loadImg("img/hbcl.png");
  let mj = 0, buts = 0, tirs = 0, arrets = 0, cadres = 0, mvp = 0;
  const sel = selSeason();
  for (const {m, evs, aw} of awardedMatches(m => sel === "all" || seasonOf(m) === sel)){
    const st = matchStats(m, evs), P = st.P[pid], G = st.G[pid]; if (!P && !G) continue;
    mj++; if (P){ buts += P.buts; tirs += P.tirs; } if (G){ arrets += G.arrets; cadres += G.cadres; } if (aw.mvp && aw.mvp.pid === pid) mvp++;
  }
  if (logo) x.drawImage(logo, 70, 70, 130, 130);
  txt(x, sel === "all" ? "TOUTES SAISONS" : "SAISON " + sel.replace("-", "–"), SW - 70, 150, 38, {a:"right", c:ink, w:700});
  // photo en médaillon
  const R = 300, cx = SW / 2, cy = 620;
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.closePath(); x.fillStyle = "rgba(0,0,0,.25)"; x.fill(); x.clip();
  if (photo){ const s = Math.max(2 * R / photo.width, 2 * R / photo.height); x.drawImage(photo, cx - photo.width * s / 2, cy - R, photo.width * s, photo.height * s); }
  else txt(x, initials(p.name), cx, cy + 70, 220, {f:DISPLAY, w:900, c:acc});
  x.restore(); x.lineWidth = 14; x.strokeStyle = acc; x.beginPath(); x.arc(cx, cy, R + 7, 0, Math.PI * 2); x.stroke();
  { const nm = String(p.name || "").toUpperCase(); let fs = 110; x.font = `900 ${fs}px ${DISPLAY}`;
    while (x.measureText(nm).width > 980 && fs > 60){ fs -= 6; x.font = `900 ${fs}px ${DISPLAY}`; }   // les noms longs rapetissent au lieu d'être coupés
    txt(x, nm, SW / 2, 1080, fs, {f:DISPLAY, w:900, c:ink, max:980}); }
  const who = hof ? `HALL OF FAME ${hof.year}` : gone ? (p.sex === "F" ? "Ancienne" : "Ancien") + (tid ? " de " + teamName(tid, curSeason()) : p.team ? " de " + p.team : " du club") : tid ? teamName(tid, curSeason()) : "Handball Club de Lille";
  txt(x, who + (p.poste ? " · " + p.poste : ""), SW / 2, 1150, 44, {c:hof ? "#F5C400" : ink, w:hof ? 800 : 600});
  const keeper = cadres > tirs;
  const tiles = keeper ? [[mj, "matchs"], [arrets, "arrêts"], [cadres ? Math.round(100 * arrets / cadres) + "%" : "–", "d'arrêts"], [mvp, "fois MVP"]]
    : [[mj, "matchs"], [buts, "buts"], [tirs ? Math.round(100 * buts / tirs) + "%" : "–", "de réussite"], [mvp, "fois MVP"]];
  tiles.forEach(([v, l], i) => { const X = 140 + (i % 2) * 420, Y = 1260 + Math.floor(i / 2) * 260;
    x.save(); x.fillStyle = "rgba(0,0,0,.22)"; x.beginPath(); x.roundRect(X, Y, 380, 220, 30); x.fill(); x.restore();
    txt(x, v, X + 190, Y + 130, 110, {f:DISPLAY, w:900, c:acc === "#16150F" ? "#16150F" : "#F5C400"}); txt(x, l, X + 190, Y + 190, 36, {c:ink, w:700}); });
  txt(x, "Handball Club de Lille · " + PUBLIC_HOST, SW / 2, SH - 90, 34, {c:ink, w:600});
  await finish(c, `HBCL-${normTxt(p.name)}.png`);
}

/* ---- annonce du prochain match, avec la compo si la convocation est faite ---- */
const siteHost = () => typeof PUBLIC_HOST !== "undefined" ? PUBLIC_HOST : "hbclille.github.io";
async function shareNext(m){
  await document.fonts.ready;
  const team = m.team, {c, x} = canvasBase(team), logo = await loadImg("img/hbcl.png");
  // une photo des archives du club en fond (membres connectés, lot photos)
  const bg = typeof photosReady === "function" && await photosReady() ? archivePick(m.id) : null;
  const onPhoto = !!(bg && await photoBackdrop(x, bg, team, true));
  const ink = onPhoto ? "#F5F1DF" : inkOf(team), acc = onPhoto ? "#F5C400" : accentOf(team);
  if (onPhoto){ x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 16; }
  if (logo) x.drawImage(logo, SW / 2 - 100, 110, 200, 200);
  const k = typeof kickoff === "function" ? kickoff(m) : null, days = k ? Math.round((new Date(m.date) - new Date(todayIso())) / 864e5) : null;
  txt(x, days === 0 ? "C'EST CE SOIR !" : days === 1 ? "C'EST DEMAIN !" : "PROCHAIN MATCH", SW / 2, 420, 92, {f:DISPLAY, w:900, c:acc});
  txt(x, mTeamName(m).toUpperCase(), SW / 2, 560, 96, {f:DISPLAY, w:900, c:ink, max:980});
  txt(x, "VS", SW / 2, 650, 50, {f:DISPLAY, w:900, c:ink});
  txt(x, (m.opponent || "").toUpperCase(), SW / 2, 750, 96, {f:DISPLAY, w:900, c:ink, max:980});
  const home = /domicile/i.test(m.place || "");
  x.save(); x.fillStyle = "rgba(0,0,0,.22)"; x.beginPath(); x.roundRect(110, 800, SW - 220, 190, 36); x.fill(); x.restore();
  txt(x, fmtLongDate(m.date, m.time), SW / 2, 875, 46, {c:"#fff", w:800, max:820});
  txt(x, `${home ? "🏠 À domicile" : "🚌 À l'extérieur"}${m.rdv ? " · RDV " + hh(m.rdv) : ""}`, SW / 2, 945, 40, {c:"#fff", w:600, max:820});
  if (m.address) txt(x, "📍 " + m.address, SW / 2, 1050, 34, {c:ink, w:600, max:940});
  // compo : convoqués, gardiens en premier
  const ids = convIds(m).filter(id => S.players[id]), gk = new Set(matchGks(m));
  const sorted = [...ids].sort((a, b) => (gk.has(b) - gk.has(a)) || pl(a).name.localeCompare(pl(b).name, "fr"));
  if (sorted.length){
    txt(x, `LA COMPO · ${sorted.length} CONVOQUÉ${sorted.length > 1 ? "S" : ""}`, SW / 2, 1150, 40, {c:acc, w:900});
    const cols = sorted.length > 9 ? 2 : 1, per = Math.ceil(sorted.length / cols), size = sorted.length > 14 ? 36 : 42, lh = size + 20;
    sorted.forEach((id, i) => { const col = Math.floor(i / per), row = i % per, X = cols === 1 ? SW / 2 : (col === 0 ? SW * .29 : SW * .71);
      txt(x, (gk.has(id) ? "🧤 " : "") + pl(id).name, X, 1225 + row * lh, size, {c:ink, w:700, max:cols === 1 ? 900 : 440}); });
  } else txt(x, "Venez nombreux nous encourager ! 📣", SW / 2, 1220, 46, {c:ink, w:700});
  txt(x, "Suivez le match en direct · " + siteHost(), SW / 2, SH - 90, 34, {c:ink, w:600});
  await finish(c, `HBCL-annonce-${m.date}-${normTxt(m.opponent || "match")}.png`);
}
const shareNextBtn = m => feat("partage") ? `<button class="btn small" data-act="share-next" data-id="${m.id}">📣 Partager l'annonce</button>` : "";
const shareResultBtn = m => feat("partage") ? `<button class="btn small" data-act="share-result" data-id="${m.id}">📸 Partager le résultat</button>` : "";
const sharePlayerBtn = pid => feat("partage") ? `<button class="btn small" data-act="share-player" data-id="${pid}">📸 Partager mes stats</button>` : "";
