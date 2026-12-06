/* HBCL · Démarrage */
"use strict";
/* ---- démarrage ---- */
(async () => {
  await Store.init();
  if (S.mode === "local"){ AUTH.role = "admin"; applyRole(); const a = document.querySelector('[data-nav="acces"]'); if (a) a.hidden = true; }
  else {
    await new Promise(res => {
      let first = true;
      Store.fb.au.onAuthStateChanged(Store.fb.auth, async u => {
        await resolveRole(u); applyRole();
        if (first){ first = false; res(); } else onRoute();
      });
    });
  }
  const to = setTimeout(() => { S.stale = true; S.loaded.players = S.loaded.matches = true; render(); }, 10000);
  const fresh = meta => { if (meta && !meta.fromCache){ clearTimeout(to); if (S.stale){ S.stale = false; } } };
  Store.sub("players", null, (docs, meta) => { S.players = Object.fromEntries(docs.map(d => [d.id, d])); S.loaded.players = true; fresh(meta); safeRender(); }, () => { S.loaded.players = true; render(); });
  loadStandings();
  Store.sub("config", null, docs => { const d = docs.find(x => x.id === "teams"); S.teamCfg = (d && d.seasons) || {}; const st = docs.find(x => x.id === "site"); S.site = st || {}; const rm = docs.find(x => x.id === "roadmap"); S.rmCfg = rm || null; const ac = docs.find(x => x.id === "activity"); S.actCfg = ac || null; const hf = docs.find(x => x.id === "hof"); S.hof = hf || null; const ar = docs.find(x => x.id === "archive"); S.archive = (ar && ar.items) || []; safeRender(); }, () => {});
  Store.sub("matches", null, (docs, meta) => { S.matches = Object.fromEntries(docs.map(d => [d.id, d])); S.loaded.matches = true; fresh(meta); safeRender(); }, () => { S.loaded.matches = true; render(); });
  window.addEventListener("hashchange", () => {
    const hs = location.hash || "#accueil";
    if (!NAV.back && hs !== NAV.last){ NAV.stack.push(NAV.last); if (NAV.stack.length > 30) NAV.stack.shift(); }
    if (NAV.back) NAV.back = false;
    if (["#accueil","#saison","#effectif"].includes(hs) && !NAV.backKeep) NAV.stack = NAV.stack.filter(x => x !== hs);
    NAV.last = hs; onRoute();
  });
  onRoute();
})();
