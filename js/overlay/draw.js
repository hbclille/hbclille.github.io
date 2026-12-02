/* HBCL overlay · Choix du match affiché, abonnement à ses actions (et à celles de la fiche jumelle en derby), chrono et exclusions */
"use strict";
function pick(){
  if (q.get("m")) return matches[q.get("m")] ? q.get("m") : null;
  const live = Object.entries(matches).filter(([, m]) => m.status !== "done" && (clockOf(m).running || m.date === todayIso() || (m.clock && m.clock.startedAt && Date.now() - m.clock.startedAt < 4 * 3600e3)));
  live.sort((a, b) => (clockOf(b[1]).running - clockOf(a[1]).running) || ((b[1].clock || {}).startedAt || 0) - ((a[1].clock || {}).startedAt || 0) || ((b[0] === cur) - (a[0] === cur)) || ((a[1].team === "vaselille") - (b[1].team === "vaselille")) * -1);
  if (live.length) return live[0][0];
  if (["wait", "pre"].includes(q.get("scene"))){ // écran d'attente ou avant-match : le prochain match
    const up = Object.entries(matches).filter(([, m]) => m.status !== "done" && (m.date || "") >= todayIso()).sort((a, b) => ((a[1].date || "") + (a[1].time || "")).localeCompare((b[1].date || "") + (b[1].time || "")));
    if (up.length) return up[0][0];
  }
  // pas de match en cours : on garde l'écran de fin du dernier match pendant 2 h
  const ended = Object.entries(matches).filter(([, m]) => m.status === "done" && m.endedAt && Date.now() - m.endedAt < 2 * 3600e3).sort((a, b) => b[1].endedAt - a[1].endedAt);
  return ended.length ? ended[0][0] : null;
}
function draw(){
  const id = pick();
  if (id !== cur){ cur = id; lastGoal = null; firstEv = true; evs = []; lastSnap = []; if (unsubEv) unsubEv(); unsubEv = id ? OV.fs.onSnapshot(OV.fs.query(OV.fs.collection(OV.db, "events"), OV.fs.where("matchId", "==", id)), sn => { lastSnap = sn.docs.map(d => d.data()); onEvents(); }) : null; }
  // derby : on suit aussi les actions de l'autre équipe du club (buteurs et gardiens des deux côtés)
  const tw = cur && matches[cur] && matches[cur].derby && matches[cur].twin && matches[matches[cur].twin] ? matches[cur].twin : null;
  if (tw !== twinId){ twinId = tw; evs2 = []; if (unsub2) unsub2(); unsub2 = tw ? OV.fs.onSnapshot(OV.fs.query(OV.fs.collection(OV.db, "events"), OV.fs.where("matchId", "==", tw)), sn => { if (!evs2.ok) firstEv = true; evs2 = sn.docs.map(d => d.data()); evs2.ok = true; onEvents(); }) : null; }
  const m = cur && matches[cur];
  $("bug").hidden = !m; $("idle").style.display = m || !q.get("bg") || q.get("scene") === "wait" ? "none" : "block";
  renderScene(m);
  if (!m) return;
  const sc = m.score || {us:0, them:0};
  $("tUs").textContent = teamName(m); $("tThem").textContent = m.opponent || "Adversaire";
  $("sUs").textContent = sc.us; $("sThem").textContent = sc.them;
  const c = clockOf(m);
  $("half").textContent = m.status === "done" ? "Fin" : (c.half === 2 ? "2e MT" : "1re MT") + (c.running ? "" : " · pause");
  const e = $("end"), sm = m.summary;
  if (m.status === "done"){
    const res = sc.us > sc.them ? "Victoire" : sc.us < sc.them ? "Défaite" : "Match nul";
    e.innerHTML = `<div class="hd"><span>Fin du match</span><span>${res}</span></div>
      <div class="sc"><span>${esc(teamName(m))}</span><b>${sc.us} – ${sc.them}</b><span>${esc(m.opponent || "Adversaire")}</span></div>
      ${sm ? `<div class="mt">Mi-temps ${sm.mt.us} – ${sm.mt.them}</div>
      <div class="cols"><div><div class="l">Meilleurs buteurs</div>${sm.top.map(x => `<div class="r"><span>${esc(x.name)}</span><b>${ptsLab(x)}</b></div>`).join("") || "–"}</div>
        <div><div class="l">Gardien</div>${sm.gk ? `<div class="r"><span>${esc(sm.gk.name)}</span><b>${sm.gk.arrets} arrêts</b></div><div style="opacity:.7;font-size:16px;margin-top:4px">${sm.gk.cadres ? Math.round(100 * sm.gk.arrets / sm.gk.cadres) : 0} % des tirs cadrés</div>` : "–"}</div></div>` : `<div style="height:16px"></div>`}`;
    e.classList.remove("on");
  } else e.classList.remove("on");
}
let excl = [];   // exclusions de 2 minutes en cours
function tick(){
  const m = cur && matches[cur]; if (!m) return;
  const now = elapsed(m), half = clockOf(m).half || 1;
  $("clk").textContent = mmss(now);
  const t = $("tmo"), left = m.tmo && m.tmo.at && m.status !== "done" ? 60 - (Date.now() - m.tmo.at) / 1000 : -99;
  t.classList.toggle("on", left > -20 && !$("tband").classList.contains("on")); t.classList.toggle("over", left <= 0);
  if (left > -20){ $("tmoT").textContent = m.tmo.side === "us" ? teamName(m) : (m.opponent || "Adversaire"); $("tmoC").textContent = left > 0 ? Math.floor(Math.ceil(left) / 60) + ":" + String(Math.ceil(left) % 60).padStart(2, "0") : "Reprise"; }
  if (left > -99){ $("tbT").textContent = m.tmo.side === "us" ? teamName(m) : (m.opponent || "Adversaire"); $("tbC").textContent = $("tmoC").textContent; $("tband").classList.toggle("over", left <= 0);
    const sc = m.score || {}; $("tbS").textContent = `${teamName(m)} ${sc.us ?? 0} – ${sc.them ?? 0} ${m.opponent || ""}`; }
  if (left <= -20 && sceneOf(m) === "tmo") draw();   // fin du temps mort : retour au score
  const act = excl.filter(e => (e.half || 1) === half && typeof e.sec === "number" && now - e.sec < 120 && now >= e.sec);
  $("excl").innerHTML = act.map(e => `<span><b>2'</b>${(players[e.pid] || {}).name || ""} ${mmss(120 - (now - e.sec))}</span>`).join("");
}
