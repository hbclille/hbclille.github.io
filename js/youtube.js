/* HBCL · Lot « youtube » : bouton « 🎬 Publier sur YouTube » sur un match terminé (admins et liveurs).
   Le bouton dépose une demande ytjobs/{match} ; le robot GitHub (robot/youtube.py, toutes les 15 min) récupère
   l'archive du live Twitch, monte le match complet et le résumé des buts, fabrique les miniatures et envoie tout
   sur la chaîne YouTube du club, en privé (YouTube l'impose aux outils non audités : on passe en public dans YouTube Studio).
   Les liens arrivent ensuite tout seuls dans « Replay et vidéos ». */
"use strict";

let ytSub = null;
function ensureYtSub(){
  if (ytSub || !feat("youtube") || !canDebrief({})) return;
  S.ytjobs = {};
  ytSub = Store.sub("ytjobs", null, docs => { S.ytjobs = Object.fromEntries(docs.map(d => [d.id, d])); safeRender(); }, () => {});
}
const ytAgo = t => { if (!t) return ""; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : `il y a ${Math.round(m / 60)} h`; };
function ytRobotBox(m){
  if (!feat("youtube") || !canDebrief(m) || S.mode === "pub" || !isPlayed(m)) return "";
  ensureYtSub();
  const j = (S.ytjobs || {})[m.id], has = (m.videos || []).some(v => v.kind === "full" || v.kind === "capsule");
  const old = m.date && (Date.now() - new Date(m.date + "T23:59").getTime()) > 7 * 864e5;
  let body;
  if (!j || j.status === "cancelled"){
    body = `<p class="muted" style="margin:0 0 8px;font-size:13px">Le robot récupère le replay Twitch, monte <b>le match complet</b> et <b>le résumé de tous les buts</b>, fabrique les miniatures et publie les deux vidéos sur la chaîne YouTube du club (en privé : tu les passes en public dans YouTube Studio).${old ? " ⚠️ Twitch efface les replays au bout de 7 jours : celui-ci n'existe peut-être plus." : ""}</p>
      <button class="btn primary" data-act="yt-ask" data-id="${m.id}">${has ? "🎬 Republier sur YouTube" : "🎬 Publier sur YouTube"}</button>`;
  } else if (j.status === "requested"){
    body = `<p style="margin:0">⏳ <b>Demande envoyée</b> ${esc(ytAgo(j.at))} par ${esc(j.by || "?")}. Le robot passe toutes les 15 minutes, puis compte 30 à 60 minutes de montage et d'envoi.</p>
      <button class="btn small" style="margin-top:8px" data-act="yt-cancel" data-id="${m.id}">Annuler la demande</button>`;
  } else if (j.status === "running"){
    body = `<p style="margin:0">⚙️ <b>Le robot travaille</b> : ${esc(j.step || "…")} <span class="muted">(${esc(ytAgo(j.updatedAt || j.startedAt))})</span></p>`;
  } else if (j.status === "done"){
    body = `<p style="margin:0 0 6px">✅ <b>Publié en privé</b> ${esc(ytAgo(j.doneAt))} : les vidéos sont ci-dessous.</p>
      <div class="row"><a class="btn small primary" href="https://studio.youtube.com/" target="_blank" rel="noopener">Passer en public dans YouTube Studio ↗</a>
      <button class="btn small" data-act="yt-ask" data-id="${m.id}">Refaire</button></div>`;
  } else {
    body = `<p style="margin:0 0 6px">❌ <b>Ça n'a pas marché</b> : ${esc(j.error || "erreur inconnue")}</p><button class="btn small" data-act="yt-ask" data-id="${m.id}">Réessayer</button>`;
  }
  return `<div class="ytbox">${body}</div>`;
}
async function ytAsk(mid){
  const m = S.matches[mid]; if (!m) return;
  const has = (m.videos || []).some(v => v.kind === "full" || v.kind === "capsule");
  if (has && S.ui.confirm !== "yt-" + mid){ S.ui.confirm = "yt-" + mid; toast("Ce match a déjà ses vidéos : touche encore pour en publier de nouvelles"); return; }
  S.ui.confirm = null;
  try { await Store.put("ytjobs", mid, {matchId:mid, status:"requested", by:myName().slice(0, 40), uid:myUid(), at:Date.now()}, {self:true}); toast("🎬 Demande envoyée au robot"); }
  catch(e){ toast("Demande refusée : vérifie que tu es bien connecté·e"); }
}
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-act=yt-ask], [data-act=yt-cancel]"); if (!t) return;
  if (t.dataset.act === "yt-ask") ytAsk(t.dataset.id);
  else Store.put("ytjobs", t.dataset.id, {matchId:t.dataset.id, status:"cancelled", by:myName().slice(0, 40), uid:myUid(), at:Date.now()}, {self:true}).catch(() => {});
});
