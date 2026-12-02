/* HBCL · Fonctions communes au site et à l'overlay du stream (aucune dépendance) :
   calcul des stats d'un match, chrono, temps morts, textes. Chargé en premier par index.html et overlay.html. */
"use strict";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normTxt = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const evSort = (a, b) => ((a.half || 1) - (b.half || 1)) || ((a.min || 0) - (b.min || 0)) || ((a.sec || 0) - (b.sec || 0)) || ((a.at || 0) - (b.at || 0));

/* ---- chrono ---- */
const clockOf = m => m.clock || {half:1, base:0, running:false, startedAt:null};
const elapsed = m => { const c = clockOf(m); return Math.max(0, (c.base || 0) + (c.running && c.startedAt ? (Date.now() - c.startedAt) / 1000 : 0)); };
const curMin = m => Math.min(m.halfLen || 30, Math.floor(elapsed(m) / 60) + 1);
const mmss = s => { s = Math.floor(s); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); };

/* ---- temps morts : 3 par équipe et par match, 2 au plus par mi-temps, 1 minute ---- */
const TMO_LEN = 60;
const tmoLeft = m => m.tmo && m.tmo.at ? TMO_LEN - (Date.now() - m.tmo.at) / 1000 : -1;
const tmoActive = m => !!(m.tmo && m.tmo.at) && m.status !== "done" && tmoLeft(m) > -20;
const tmoText = s => { if (s <= 0) return "reprise"; const k = Math.ceil(s); return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, "0")}`; };

/* ---- buteurs : classés aux points (un but de fille compte double quand le match le prévoit), puis aux buts ---- */
const byPts = (a, b) => ((b.pts ?? b.buts) || 0) - ((a.pts ?? a.buts) || 0) || (b.buts || 0) - (a.buts || 0);
const ptsLab = x => x.pts && x.pts !== x.buts ? `${x.buts} · ${x.pts} pts` : String(x.buts);
const butsPts = x => `${x.buts} but${x.buts > 1 ? "s" : ""}` + (x.pts && x.pts !== x.buts ? ` · ${x.pts} pts` : "");

/* ---- stats d'un match ----
   evs : actions du match (tir = tir d'un joueur du club ; gb = tir adverse face à notre gardien ; sanc ; tm)
   sexOf(pid) : "F" pour une joueuse (but compté double si le match l'a prévu, sauf à 7 m) */
function computeMatchStats(m, evs, sexOf){
  const H = m.halfLen || 30, dbl = m.femaleDouble !== false, n = 2 * H;
  const P = {}, G = {};
  const np = () => ({tirs:0, buts:0, arret:0, cote:0, rate:0, pts:0, st:0, sb:0, deux:0, jaune:0, rouge:0, h:[{tirs:0,buts:0},{tirs:0,buts:0}]});
  const ng = () => ({cadres:0, arrets:0, buts:0, cote:0, pts:0, h:[{cadres:0,arrets:0},{cadres:0,arrets:0}]});
  const tl = Array.from({length:n}, () => ({us:0, them:0, shots:0, goals:0, faced:0, saves:0}));
  let gF = 0, gH = 0;
  for (const e of evs){
    const hi = e.half === 2 ? 1 : 0;
    const idx = Math.min(n, Math.max(1, hi * H + (e.min || 1))) - 1;
    if (e.kind === "tir"){
      const p = P[e.pid] ||= np();
      p.tirs++; p[e.res] = (p[e.res] || 0) + 1; p.h[hi].tirs++; tl[idx].shots++;
      if (e.seven){ p.st++; if (e.res === "but") p.sb++; }
      if (e.res === "but"){
        const isF = sexOf(e.pid) === "F"; const pts = dbl && isF && !e.seven ? 2 : 1;
        p.buts++; p.pts += pts; p.h[hi].buts++; tl[idx].goals++; tl[idx].us += pts; isF ? gF++ : gH++;
      }
    } else if (e.kind === "gb"){
      const g = G[e.pid || "_"] ||= ng();
      if (e.res === "cote"){ g.cote++; continue; }
      g.cadres++; g.h[hi].cadres++; tl[idx].faced++;
      if (e.res === "arret"){ g.arrets++; g.h[hi].arrets++; tl[idx].saves++; }
      else { const pts = e.res === "butF" && dbl && !e.seven ? 2 : 1; g.buts++; g.pts += pts; tl[idx].them += pts; }
    } else if (e.kind === "sanc"){
      const p = P[e.pid] ||= np(); p[e.res] = (p[e.res] || 0) + 1;
    }
  }
  const cum = [], acc = {us:0, them:0, shots:0, goals:0, faced:0, saves:0};
  tl.forEach(t => { for (const k in acc) acc[k] += t[k]; cum.push({...acc}); });
  const T = cum[cum.length - 1] || acc;
  return {P, G, tl, cum, T, H, n, gF, gH, dbl, sanctions: evs.filter(e => e.kind === "sanc").length};
}
