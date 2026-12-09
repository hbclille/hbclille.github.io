/* HBCL · Lot « photos » : la galerie du club, façon réseau social.
   Tout compte connecté (e-mail validé) publie des photos : d'un match, d'un événement du club (soirée de Noël…) ou sans rien.
   On peut taguer les joueurs, réagir (🔥 👏 😂 🤾), et il y a des classements. Les stories et visuels de partage s'en servent.

   STOCKAGE (branchable) : tout passe par PhotoStore ci-dessous.
   - "inline" (aujourd'hui, sans carte bancaire) : la photo, compressée dans le navigateur (~250 Ko), est rangée dans la base
     Firestore (collection photoData), à côté de sa fiche légère (collection photos : miniature + infos). Quota gratuit : 1 Go.
   - "storage" (demain, formule Blaze) : la photo part dans Cloud Storage et la fiche garde seulement son adresse (champ url).
     Il suffira d'écrire PhotoStore.backends.storage et de passer PHOTO_BACKEND à "storage" : les anciennes photos restent lisibles.
   Base : photos/{id}, photoData/{id}, photoReacts/{photo}_{compte}, photoFlags/{photo}_{compte} (règles dans firestore.rules). */
"use strict";

const PHOTO_BACKEND = "inline";
const PH_FULL = 1440, PH_FULL_MAX = 380000;   // grand format : 1440 px de côté au plus, ~380 000 caractères au plus (limite d'un document : 1 Mo)
const PH_THUMB = 720, PH_THUMB_MAX = 90000;   // miniature du fil (assez nette pour l'afficher en grand ; la pleine définition ne se charge qu'à l'ouverture)
const REACTS = [["fire", "🔥"], ["clap", "👏"], ["lol", "😂"], ["hand", "🤾"]];
const REACT_IC = Object.fromEntries(REACTS);

const PhotoStore = {
  backends: {
    inline: {
      async save(id, full){ await Store.put("photoData", id, {uid:myUid(), data:full}, {self:true}); return {store:"inline"}; },
      async load(p){ const d = await Store.get("photoData", p.id); return d && d.data; },
      async remove(p){ try { await Store.del("photoData", p.id, {self:true}); } catch(e){} try { await Store.del("photoData", p.id + "_t", {self:true}); } catch(e){} },
    },
    /* storage: { save(id, full) → {store:"storage", url}, load(p) → p.url, remove(p) } : à écrire le jour où on passe en Blaze */
  },
  cache: {},
  save(id, full){ return this.backends[PHOTO_BACKEND].save(id, full); },
  async url(p){
    if (!p) return null; if (p.url) return p.url;
    if (this.cache[p.id]) return this.cache[p.id];
    const b = this.backends[p.store || "inline"]; const u = b ? await b.load(p).catch(() => null) : null;
    if (u) this.cache[p.id] = u; return u || p.thumb || PH_THUMBS[p.id];
  },
  remove(p){ const b = this.backends[p.store || "inline"]; return b ? b.remove(p) : null; },
};

/* ---- abonnements (seulement quand on ouvre la galerie ou une fiche joueur) ---- */
let photoSubs = null;
function ensurePhotoSubs(){
  if (photoSubs || !feat("photos") || !canPlay()) return;
  S.photos = S.photos || []; S.photoReacts = S.photoReacts || [];
  photoSubs = [Store.sub("photos", null, d => { S.photos = d.sort((a, b) => (b.at || 0) - (a.at || 0)); S.photosLoaded = true; safeRender(); }, () => { S.photosLoaded = true; safeRender(); }),
               Store.sub("photoReacts", null, d => { S.photoReacts = d; safeRender(); }, () => {})];
  if (isAdmin()) photoSubs.push(Store.sub("photoFlags", null, d => { S.photoFlags = d; safeRender(); }, () => {}));
}

/* miniatures à la demande : <img data-th> se remplit quand elle approche de l'écran (anciennes photos : miniature déjà dans le document) */
const PH_THUMBS = {}, PH_BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
const phSrc = p => p.thumb || PH_THUMBS[p.id] || (p.archive ? "" : null);
function phImg(p, attrs = ""){
  const s = phSrc(p);
  return `<img src="${s ? esc(s) : PH_BLANK}" ${s ? "" : `data-th="${esc(p.id)}" class="ph-wait" `}${attrs} alt="${esc(p.caption || "Photo du club")}" loading="lazy">`;
}
let phThObs = null;
function loadThumbs(){
  const imgs = document.querySelectorAll("img[data-th]:not([data-th-go])"); if (!imgs.length) return;
  phThObs = phThObs || new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting){ const im = e.target; phThObs.unobserve(im); fetchThumb(im.dataset.th); } }, {rootMargin:"600px"});
  imgs.forEach(im => { im.dataset.thGo = "1"; if (PH_THUMBS[im.dataset.th]) setThumb(im.dataset.th); else phThObs.observe(im); });
}
const phThWait = {};
async function fetchThumb(id){
  if (PH_THUMBS[id]){ setThumb(id); return; }
  if (phThWait[id]) return; phThWait[id] = true;
  try { const d = await Store.get("photoData", id + "_t"); if (d && d.data){ PH_THUMBS[id] = d.data; setThumb(id); } } catch(e){} finally { delete phThWait[id]; }
}
function setThumb(id){ document.querySelectorAll(`img[data-th="${CSS.escape(id)}"]`).forEach(im => { if (im.src === PH_BLANK || im.classList.contains("ph-wait")){ im.src = PH_THUMBS[id]; im.classList.remove("ph-wait"); } }); }

const photoById = id => (S.photos || []).find(p => p.id === id) || archiveItem(id);
function reactsOf(id){
  const c = {}, mine = new Set();
  for (const r of S.photoReacts || []) if (r.photoId === id) for (const k of r.r || []){ c[k] = (c[k] || 0) + 1; if (r.uid === myUid()) mine.add(k); }
  return {c, mine, n:Object.values(c).reduce((a, b) => a + b, 0)};
}
const noTag = pid => !!(S.players[pid] || {}).noTag;
function ctxOf(p){
  if (p.matchId && S.matches[p.matchId]){ const m = S.matches[p.matchId]; return {ic:"🤾", label:`${mTeamName(m)} – ${m.opponent || "match"}`, sub:fmtDate(m.date), href:`#stats-${m.id}`, key:"m-" + m.id, date:m.date}; }
  if (p.eventId){ const e = clubEvents().find(x => x.id === p.eventId); if (e) return {ic:e.emoji || "🎉", label:e.title, sub:fmtDate(e.date), key:"e-" + e.id, date:e.date}; }
  return null;
}

/* ---- compression dans le navigateur ---- */
async function shrink(file, side, maxLen){
  const bmp = await createImageBitmap(file, {imageOrientation:"from-image"}).catch(() => null);
  const src = bmp || await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  let s = Math.min(1, side / Math.max(src.width, src.height)), url = "", w = 0, h = 0;
  for (let k = 0; k < 4; k++){
    w = Math.round(src.width * s); h = Math.round(src.height * s);
    const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(src, 0, 0, w, h);
    for (let q = .82; q >= .45; q -= .09){ url = c.toDataURL("image/jpeg", q); if (url.length <= maxLen) return {url, w, h}; }
    s *= .8;
  }
  return {url, w, h};
}

/* ---- publication ---- */
async function pickPhotos(files){
  if (!canPlay()) return toast("Connecte-toi (e-mail validé) pour publier une photo");
  const list = [...files].filter(f => /^image\//.test(f.type)).slice(0, 10); if (!list.length) return;
  toast("Préparation…");
  const items = [];
  for (const f of list){ try { items.push({file:f, prev:(await shrink(f, PH_THUMB, PH_THUMB_MAX)).url}); } catch(e){} }
  if (!items.length) return toast("Impossible de lire ces images");
  const recent = recentMatches()[0];
  S.ui.upl = {items, ctx:recent && recent.date && Date.now() - new Date(recent.date + "T23:59").getTime() < 3 * 864e5 ? "m-" + recent.id : "", pids:[], caption:""};
  render(); setTimeout(() => { const el = document.getElementById("upl"); if (el) el.scrollIntoView({behavior:"smooth", block:"start"}); }, 50);
}
const recentMatches = () => oneDerbyAll(matchesArr().filter(m => isPlayed(m) && (!m.date || m.date <= todayIso()))).slice(0, 25);
const oneDerbyAll = list => typeof oneDerby === "function" ? oneDerby(list) : list;
function ctxPlayers(ctx){
  if (ctx && ctx.startsWith("m-")){ const m = S.matches[ctx.slice(2)]; if (m){ const tw = twinOf(m); const ids = [...convIds(m), ...(tw ? convIds(tw) : [])].filter(id => S.players[id]); if (ids.length) return [...new Set(ids)]; } }
  return Object.keys(S.players).filter(id => S.players[id].name);
}
async function publishPhotos(){
  const u = S.ui.upl; if (!u || u.busy) return;
  const cap = (document.getElementById("upl-cap") || {}).value || ""; u.caption = cap.trim().slice(0, 280);
  u.busy = true; render();
  const base = {uid:myUid(), by:myName().slice(0, 40), byPid:AUTH.pid || null, caption:u.caption, pids:u.pids.filter(id => !noTag(id)).slice(0, 30), matchId:null, eventId:null, at:Date.now()};
  if (u.ctx.startsWith("m-")) base.matchId = u.ctx.slice(2); else if (u.ctx.startsWith("e-")) base.eventId = u.ctx.slice(2);
  let ok = 0;
  for (const it of u.items){
    try {
      const id = uid("ph"), full = await shrink(it.file, PH_FULL, PH_FULL_MAX), thumb = await shrink(it.file, PH_THUMB, PH_THUMB_MAX);
      const where = await PhotoStore.save(id, full.url);
      // la miniature vit à part (photoData/{id}_t) : le fil ne la télécharge que quand la photo arrive à l'écran
      await Store.put("photoData", id + "_t", {uid:myUid(), data:thumb.url}, {self:true}); PH_THUMBS[id] = thumb.url;
      await Store.put("photos", id, {...base, ...where, thumb:"", w:full.w, h:full.h, at:base.at + ok}, {self:true});
      PhotoStore.cache[id] = full.url; ok++;
    } catch(e){ console.error(e); }
  }
  S.ui.upl = null; render();
  toast(ok ? `📸 ${ok} photo${ok > 1 ? "s" : ""} publiée${ok > 1 ? "s" : ""} !` : "Publication refusée. Réessaie.");
}

/* ---- actions ---- */
async function toggleReact(id, k){
  if (!canPlay()) return;
  const doc = (S.photoReacts || []).find(r => r.photoId === id && r.uid === myUid());
  const set = new Set(doc ? doc.r : []); set.has(k) ? set.delete(k) : set.add(k);
  try {
    if (set.size) await Store.put("photoReacts", `${id}_${myUid()}`, {photoId:id, uid:myUid(), r:[...set]}, {self:true});
    else await Store.del("photoReacts", `${id}_${myUid()}`, {self:true});
  } catch(e){}
}
async function deletePhoto(id){
  const p = photoById(id); if (!p) return;
  try { await Store.del("photos", id, {self:true}); await PhotoStore.remove(p); S.ui.lb = null; drawLightbox(); toast("Photo supprimée"); } catch(e){}
}
async function untagMe(id){
  const p = photoById(id); if (!p || !AUTH.pid) return;
  const d = {...p}; delete d.id; d.pids = (p.pids || []).filter(x => x !== AUTH.pid);
  try { await Store.put("photos", id, d, {self:true}); toast("Tu n'es plus tagué·e sur cette photo"); } catch(e){}
}
async function flagPhoto(id){
  try { await Store.put("photoFlags", `${id}_${myUid()}`, {photoId:id, uid:myUid(), at:Date.now()}, {self:true}); toast("Merci, Jules va regarder cette photo"); } catch(e){}
}
const canDel = p => isAdmin() || p.uid === myUid();

/* ---- affichage ---- */
const tagLinks = p => (p.pids || []).filter(id => S.players[id]).map(id => `<a href="#joueur-${id}">${esc(pl(id).name)}</a>`).join(", ");
function reactBar(p, big){
  const R = reactsOf(p.id);
  return `<div class="ph-react${big ? " big" : ""}">${REACTS.map(([k, ic]) => `<button class="${R.mine.has(k) ? "on" : ""}" data-act="ph-react" data-id="${p.id}" data-k="${k}" aria-label="Réagir ${ic}">${ic}${R.c[k] ? `<b>${R.c[k]}</b>` : ""}</button>`).join("")}</div>`;
}
function photoCard(p, big){
  const flags = isAdmin() ? (S.photoFlags || []).filter(f => f.photoId === p.id).length : 0;
  return `<figure class="ph-card${big ? " big" : ""}">
    <button class="ph-img" data-act="ph-open" data-id="${p.id}" aria-label="Agrandir">${phImg(p)}${flags ? `<i class="ph-flag">⚠️ ${flags}</i>` : ""}</button>
    <figcaption>${p.caption ? `<p>${esc(p.caption)}</p>` : ""}${(p.pids || []).length ? `<div class="ph-tags">🏷️ ${tagLinks(p)}</div>` : ""}
      <div class="ph-by">📷 ${esc(p.by || "?")} · ${esc(new Date(p.at).toLocaleDateString("fr-FR", {day:"numeric", month:"short"}))}</div>${reactBar(p)}</figcaption></figure>`;
}
function composer(){
  const u = S.ui.upl; if (!u) return "";
  const evs = clubEvents().filter(e => e.date <= todayIso()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  const opts = `<option value="">Rien de spécial</option>
    ${recentMatches().length ? `<optgroup label="Un match">${recentMatches().map(m => `<option value="m-${m.id}" ${u.ctx === "m-" + m.id ? "selected" : ""}>${esc(fmtDate(m.date).slice(0, 5))} · ${esc(mTeamName(m))} – ${esc(m.opponent || "")}</option>`).join("")}</optgroup>` : ""}
    ${evs.length ? `<optgroup label="Un événement du club">${evs.map(e => `<option value="e-${esc(e.id)}" ${u.ctx === "e-" + e.id ? "selected" : ""}>${esc(fmtDate(e.date).slice(0, 5))} · ${esc(e.emoji || "🎉")} ${esc(e.title)}</option>`).join("")}</optgroup>` : ""}`;
  const ids = ctxPlayers(u.ctx).sort((a, b) => pl(a).name.localeCompare(pl(b).name, "fr"));
  return `<div class="section ph-comp" id="upl"><h3 style="margin:0 0 10px">Nouvelle publication</h3>
    <div class="ph-prev">${u.items.map(it => `<img src="${it.prev}" alt="">`).join("")}</div>
    <label class="f">C'était pendant…<select id="upl-ctx">${opts}</select></label>
    <label class="f">Un petit mot (facultatif)<input id="upl-cap" maxlength="280" value="${esc(u.caption)}" placeholder="ex. Quelle ambiance ce soir !"></label>
    ${tagPicker(u)}
    <div class="row"><button class="btn primary" data-act="upl-go" ${u.busy ? "disabled" : ""}>${u.busy ? "Envoi en cours…" : `Publier ${u.items.length > 1 ? `les ${u.items.length} photos` : "la photo"}`}</button><button class="btn" data-act="upl-cancel">Annuler</button></div></div>`;
}
/* qui est sur la photo ? la saison en cours d'abord (par équipe), les joueurs du match en tête, les anciens derrière un bouton, et une recherche */
function tagPicker(u){
  const tag = id => noTag(id) ? `<span class="tag off" title="Ne souhaite pas être tagué·e">${esc(pl(id).name)} 🚫</span>`
    : `<button class="tag${u.pids.includes(id) ? " on" : ""}" data-act="upl-tag" data-id="${id}" data-q="${esc(normTxt(pl(id).name))}">${esc(pl(id).name)}</button>`;
  const byName = (a, b) => pl(a).name.localeCompare(pl(b).name, "fr");
  const all = Object.keys(S.players).filter(id => S.players[id].name).sort(byName);
  const cur = all.filter(id => S.players[id].active !== false), old = all.filter(id => S.players[id].active === false);
  const m = u.ctx && u.ctx.startsWith("m-") ? S.matches[u.ctx.slice(2)] : null;
  const onSheet = m ? ctxPlayers(u.ctx).filter(id => S.players[id]).sort(byName) : [];
  const teamOf = id => teamIdByName(pl(id).team) || "";
  const blocks = [];
  if (onSheet.length) blocks.push([`Sur la feuille de match`, onSheet]);
  const rest = cur.filter(id => !onSheet.includes(id));
  for (const t of TEAMS){ const l = rest.filter(id => teamOf(id) === t.id); if (l.length) blocks.push([`${onSheet.length ? "Le reste de " : ""}${teamName(t.id, curSeason())}`, l]); }
  const noTeam = rest.filter(id => !teamOf(id)); if (noTeam.length) blocks.push(["Équipe à définir", noTeam]);
  const sel = u.pids.filter(id => S.players[id]);
  return `<div class="f ph-tagbox"><span>Qui est sur la photo ? <small class="muted">(touche pour taguer)</small></span>
    ${sel.length ? `<div class="ph-sel">${sel.map(id => `<button class="tag on" data-act="upl-tag" data-id="${id}">${esc(pl(id).name)} ✕</button>`).join("")}</div>` : ""}
    <input id="upl-q" type="search" placeholder="🔎 Chercher un nom (anciens compris)…" value="${esc(u.q || "")}" autocomplete="off">
    <div class="ph-pickwrap${u.q ? " searching" : ""}">
      ${blocks.map(([t, l]) => `<div class="ph-pickgrp"><small class="muted">${esc(t)}</small><div class="ph-pick">${l.map(tag).join("")}</div></div>`).join("")}
      ${old.length ? `<div class="ph-pickgrp old${u.showOld ? " open" : ""}"><button class="btn small" data-act="upl-old">${u.showOld ? "Masquer les anciens" : `🪦 Afficher les anciens (${old.length})`}</button>
        <div class="ph-pick">${old.map(tag).join("")}</div></div>` : ""}
      <p class="muted ph-none" hidden>Personne à ce nom.</p></div></div>`;
}
function filterTags(){
  const q = normTxt((document.getElementById("upl-q") || {}).value || ""), box = document.querySelector(".ph-pickwrap"); if (!box) return;
  if (S.ui.upl) S.ui.upl.q = q;
  box.classList.toggle("searching", !!q);
  let n = 0;
  box.querySelectorAll(".ph-pick .tag").forEach(b => { const ok = !q || (b.dataset.q || normTxt(b.textContent)).includes(q); b.hidden = !ok; if (ok) n++; });
  box.querySelectorAll(".ph-pickgrp").forEach(g => { g.hidden = !!q && !g.querySelector(".tag:not([hidden])"); });
  box.querySelector(".ph-none").hidden = !q || n > 0;
}
document.addEventListener("input", ev => { if (ev.target.id === "upl-q") filterTags(); });

const uploadBtn = (label = "📸 Ajouter des photos") => `<label class="btn primary ph-add">${label}<input type="file" accept="image/*" multiple data-phupload hidden></label>`;

function viewGallery(){
  const head = `<div class="eyebrow">Le club en images</div><h1>📸 La galerie</h1>`;
  if (!AUTH.user) return head + `<div class="empty" style="margin-top:16px"><b>Les photos du club sont réservées aux membres</b><span>Connecte-toi pour voir, publier et réagir aux photos des matchs et des soirées.</span><a class="btn primary" href="#connexion">Me connecter</a></div>`;
  if (!canPlay()) return head + `<div class="empty" style="margin-top:16px"><b>Valide ton adresse e-mail</b><span>Clique sur le lien reçu par e-mail pour accéder à la galerie.</span></div>`;
  ensurePhotoSubs();
  const tab = S.ui.phTab || "fil";
  const tabs = `<div class="tabs" role="tablist">${[["fil", "Le fil"], ["top", "🏆 Classements"], ...((S.archive || []).length ? [["arc", "🗂️ Archives"]] : [])].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-act="ph-tab" data-k="${k}">${l}</button>`).join("")}</div>`;
  const intro = `<p class="muted" style="margin:4px 0 12px">Matchs, soirées, entraînements… poste tes photos, tague les copains et réagis. Les meilleures finissent dans les stories du club.</p>`;
  const body = tab === "arc" ? archiveView() : !S.photosLoaded ? `<div class="empty">Chargement des photos…</div>` : tab === "top" ? photoBoards() : photoFeed();
  return head + intro + (feat("gamification") ? starBanner() : "") + `<div class="row" style="margin-bottom:12px">${uploadBtn()}</div>` + composer() + tabs + body;
}
function photoFeed(){
  const ps = S.photos || []; if (!ps.length) return `<div class="empty"><b>Aucune photo pour l'instant</b><span>Lance la galerie avec la première photo !</span></div>`;
  const filt = S.ui.phFilter || "";
  const groups = [], byKey = {};
  for (const p of ps){
    const c = ctxOf(p), k = c ? c.key : "d-" + new Date(p.at).toISOString().slice(0, 10);
    if (filt && filt !== (c ? c.key : "")) continue;
    if (!byKey[k]){ byKey[k] = {c, at:p.at, list:[]}; groups.push(byKey[k]); }
    byKey[k].list.push(p);
  }
  const flagged = isAdmin() ? new Set((S.photoFlags || []).map(f => f.photoId)) : new Set();
  return (flagged.size ? `<div class="section ph-alert">⚠️ ${flagged.size} photo${flagged.size > 1 ? "s" : ""} signalée${flagged.size > 1 ? "s" : ""} : elles portent un badge ⚠️ dans le fil.</div>` : "")
    + (filt ? `<div class="row" style="margin-bottom:8px"><button class="btn small" data-act="ph-filter" data-k="">← Toutes les photos</button></div>` : "")
    + phPage(groups).shown.map(g => `<section class="ph-group"><h3>${g.c ? `${esc(g.c.ic)} ${g.c.href ? `<a href="${g.c.href}">${esc(g.c.label)}</a>` : esc(g.c.label)} <small class="muted">${esc(g.c.sub)}</small>${!filt ? `<button class="btn small sp" data-act="ph-filter" data-k="${esc(g.c.key)}">Tout voir</button>` : ""}`
        : `🗓️ ${esc(new Date(g.at).toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"}))}`}</h3>
      ${phPost(g.list)}</section>`).join("")
    + (phPage(groups).more ? `<div id="ph-sentinel" class="ph-loadmore"><span class="muted">📸 Encore des photos…</span><button class="btn small" data-act="ph-more">Voir plus</button></div>` : "");
}
/* défilement infini : on n'affiche que les ~10 premières photos, la suite arrive en scrollant */
const PH_STEP = 10;
function phPage(groups){
  const max = S.ui.phShow || PH_STEP; let n = 0; const shown = [];
  for (const g of groups){ if (n >= max) break; shown.push(g); n += Math.min(g.list.length, 4); }
  return {shown, more:shown.length < groups.length};
}
let phMoreObs = null;
function watchMore(){
  const el = document.getElementById("ph-sentinel"); if (!el || el.dataset.w) return; el.dataset.w = "1";
  phMoreObs && phMoreObs.disconnect();
  phMoreObs = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ phMoreObs.disconnect(); S.ui.phShow = (S.ui.phShow || PH_STEP) + PH_STEP; safeRender(); } }, {rootMargin:"500px"});
  phMoreObs.observe(el);
}
/* une publication du fil : 1 photo en grand, sinon une mosaïque (2, 3, 4 cases, « +N » au-delà) */
function phPost(list){
  if (list.length === 1) return `<div class="ph-post" data-list="${list[0].id}">${photoCard(list[0], true)}</div>`;
  const n = list.length, show = list.slice(0, 4), more = n - 4;
  const tile = (p, i) => { const R = reactsOf(p.id), last = i === 3 && more > 0;
    return `<button class="ph-tile" data-act="ph-open" data-id="${p.id}" aria-label="Agrandir">${phImg(p)}
      ${last ? `<b class="ph-more">+${more + 1}</b>` : R.n ? `<i class="ph-rc">${R.n} ${REACT_IC[Object.entries(R.c).sort((a, b) => b[1] - a[1])[0][0]] || "🔥"}</i>` : ""}</button>`; };
  const by = [...new Set(list.map(p => p.by || "?"))], caps = list.filter(p => p.caption).slice(0, 2), tags = [...new Set(list.flatMap(p => p.pids || []))].filter(id => S.players[id]);
  const tot = list.reduce((a, p) => a + reactsOf(p.id).n, 0);
  return `<div class="ph-post multi" data-list="${list.map(p => p.id).join(",")}">
    <div class="ph-mosaic m${Math.min(n, 4)}">${show.map(tile).join("")}</div>
    <div class="ph-postfoot">${caps.map(p => `<p>${esc(p.caption)}</p>`).join("")}
      ${tags.length ? `<div class="ph-tags">🏷️ ${tags.slice(0, 8).map(id => `<a href="#joueur-${id}">${esc(pl(id).name)}</a>`).join(", ")}${tags.length > 8 ? ` et ${tags.length - 8} autres` : ""}</div>` : ""}
      <div class="ph-by">📷 ${by.slice(0, 3).map(esc).join(", ")}${by.length > 3 ? "…" : ""} · ${n} photos${tot ? ` · ${tot} réaction${tot > 1 ? "s" : ""}` : ""} · <span class="muted">touche une photo pour réagir</span></div></div></div>`;
}
/* les grandes photos du fil passent en pleine définition quand elles arrivent à l'écran */
let phHiObs = null;
function photosHiRes(){
  const imgs = document.querySelectorAll("img[data-hi]:not([data-hi-done])"); if (!imgs.length) return;
  phHiObs = phHiObs || new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting){ const im = e.target; phHiObs.unobserve(im);
    PhotoStore.url(photoById(im.dataset.hi)).then(u => { if (u && u.startsWith("data:")) im.src = u; }).catch(() => {}); } }, {rootMargin:"300px"});
  imgs.forEach(im => { im.dataset.hiDone = "1"; phHiObs.observe(im); });
}
function photoRanks(){
  const ps = S.photos || [], ym = new Date().toISOString().slice(0, 7);
  const score = p => reactsOf(p.id).n;
  const month = ps.filter(p => new Date(p.at).toISOString().slice(0, 7) === ym).sort((a, b) => score(b) - score(a));
  const prevYm = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7); })();
  const prev = ps.filter(p => new Date(p.at).toISOString().slice(0, 7) === prevYm).sort((a, b) => score(b) - score(a));
  const shooters = {}, stars = {};
  for (const p of ps){ const s = shooters[p.uid] ||= {name:p.by, n:0, r:0}; s.n++; s.r += score(p); s.name = p.by || s.name;
    for (const id of p.pids || []) if (S.players[id]) stars[id] = (stars[id] || 0) + 1; }
  return {month, prev, shooters:Object.entries(shooters).sort((a, b) => (b[1].n + b[1].r) - (a[1].n + a[1].r)), stars:Object.entries(stars).sort((a, b) => b[1] - a[1])};
}
function photoBoards(){
  const R = photoRanks(), md = ["🥇", "🥈", "🥉"];
  const top = R.month[0] && reactsOf(R.month[0].id).n ? R.month[0] : null, ptop = R.prev[0] && reactsOf(R.prev[0].id).n ? R.prev[0] : null;
  const potm = (p, t) => p ? `<div class="ph-potm"><button class="ph-img" data-act="ph-open" data-id="${p.id}">${phImg(p)}</button><div><small>${t}</small><b>📷 ${esc(p.by || "?")}</b>${p.caption ? `<p>${esc(p.caption)}</p>` : ""}<span>${reactsOf(p.id).n} réaction${reactsOf(p.id).n > 1 ? "s" : ""}</span></div></div>` : "";
  return `<div class="section"><h3>🏆 Photo du mois</h3>${top ? potm(top, "En tête ce mois-ci") : `<p class="muted" style="margin:0">Pas encore de photo avec des réactions ce mois-ci : à vos 🔥 !</p>`}${ptop ? potm(ptop, "Gagnante du mois dernier") : ""}</div>
    <div class="section"><h3>📷 Les paparazzis</h3>${R.shooters.length ? `<div class="pr-board">${R.shooters.slice(0, 10).map(([u, s], i) => `<div class="pr-row${u === myUid() ? " me" : ""}"><span class="rk">${md[i] || i + 1}</span><span>${esc(s.name || "?")}</span><small>${s.n} photo${s.n > 1 ? "s" : ""}</small><b class="num">${s.r} ❤</b></div>`).join("")}</div>` : `<p class="muted" style="margin:0">Personne n'a encore publié.</p>`}</div>
    <div class="section"><h3>🌟 Les stars de la galerie</h3>${R.stars.length ? `<div class="pr-board">${R.stars.slice(0, 10).map(([id, n], i) => `<div class="pr-row${id === AUTH.pid ? " me" : ""}"><span class="rk">${md[i] || i + 1}</span><a href="#joueur-${id}">${esc(pl(id).name)}</a><small></small><b class="num">${n} photo${n > 1 ? "s" : ""}</b></div>`).join("")}</div>` : `<p class="muted" style="margin:0">Tague les joueurs sur les photos pour lancer ce classement.</p>`}</div>`;
}
/* bloc « Ses photos » sur la fiche joueur */
function playerPhotos(pid){
  if (!feat("photos") || !canPlay()) return "";
  ensurePhotoSubs();
  const ps = (S.photos || []).filter(p => (p.pids || []).includes(pid)); if (!ps.length) return "";
  return `<div class="section"><h2>📸 Ses photos <small class="muted">${ps.length}</small></h2><div class="ph-strip">${ps.slice(0, 12).map(p => `<button class="ph-img" data-act="ph-open" data-id="${p.id}">${phImg(p)}</button>`).join("")}</div>
    ${ps.length > 12 ? `<a class="btn small" href="#galerie">Voir toute la galerie</a>` : ""}</div>`;
}

/* ---- grand format ---- */
function lbHost(){ let h = document.getElementById("lightbox"); if (!h){ h = document.createElement("div"); h.id = "lightbox"; document.body.appendChild(h); } return h; }
async function openPhoto(id, list){
  S.ui.lb = {id, list:list || (S.photos || []).map(p => p.id)}; drawLightbox();
  const p = photoById(id); const u = await PhotoStore.url(p);
  if (S.ui.lb && S.ui.lb.id === id){ const im = document.querySelector("#lightbox .lb-img"); if (im && u) im.src = u; }
}
function drawLightbox(){
  const h = lbHost(), st = S.ui.lb, p = st && photoById(st.id);
  if (!p){ h.innerHTML = ""; document.documentElement.classList.remove("story-open"); return; }
  document.documentElement.classList.add("story-open");
  const c = ctxOf(p), i = st.list.indexOf(p.id), tagged = AUTH.pid && (p.pids || []).includes(AUTH.pid);
  h.innerHTML = `<div class="lb scrim" data-act="lb-close"><div class="lb-box" data-stop>
    <button class="st-x" data-act="lb-close" aria-label="Fermer">✕</button>
    <div class="lb-pic"><img class="lb-img" src="${esc(PhotoStore.cache[p.id] || phSrc(p) || PH_BLANK)}" alt="${esc(p.caption || "")}">
      ${i > 0 ? `<button class="lb-nav prev" data-act="lb-go" data-d="-1" aria-label="Précédente">‹</button>` : ""}${i < st.list.length - 1 ? `<button class="lb-nav next" data-act="lb-go" data-d="1" aria-label="Suivante">›</button>` : ""}</div>
    <div class="lb-info">${c ? `<div class="ph-ctx">${esc(c.ic)} ${esc(c.label)} · ${esc(c.sub)}</div>` : ""}${p.caption ? `<p>${esc(p.caption)}</p>` : ""}
      ${(p.pids || []).length ? `<div class="ph-tags">🏷️ ${tagLinks(p)}</div>` : ""}
      <div class="ph-by">📷 ${esc(p.by || "?")} · ${esc(new Date(p.at).toLocaleDateString("fr-FR", {day:"numeric", month:"long", year:"numeric"}))}</div>
      ${reactBar(p, true)}
      <div class="row lb-tools">${tagged ? `<button class="btn small" data-act="ph-untag" data-id="${p.id}">Me retirer du tag</button>` : ""}
        ${canDel(p) ? `<button class="btn small ${S.ui.confirm === "phd-" + p.id ? "danger" : ""}" data-act="ph-del" data-id="${p.id}">${S.ui.confirm === "phd-" + p.id ? "Confirmer la suppression" : "Supprimer"}</button>` : ""}
        ${p.uid !== myUid() ? `<button class="btn small" data-act="ph-flag" data-id="${p.id}">Signaler</button>` : ""}</div></div></div></div>`;
}
function lbGo(d){ const st = S.ui.lb; if (!st) return; const i = st.list.indexOf(st.id) + d; if (i < 0 || i >= st.list.length) return; openPhoto(st.list[i], st.list); }
addEventListener("keydown", e => { if (!S.ui.lb) return; if (e.key === "Escape"){ S.ui.lb = null; drawLightbox(); } else if (e.key === "ArrowRight") lbGo(1); else if (e.key === "ArrowLeft") lbGo(-1); });

/* ---- pour les stories et visuels : les meilleures photos d'un match, d'un joueur ou d'un mois ---- */
const bestPhotos = filter => (S.photos || []).filter(filter).sort((a, b) => reactsOf(b.id).n - reactsOf(a.id).n || b.at - a.at);
const matchPhotos = m => bestPhotos(p => p.matchId === m.id || (m.twin && p.matchId === m.twin));
const monthPhotos = ym => bestPhotos(p => new Date(p.at).toISOString().slice(0, 7) === ym);

/* ---- clics et champs ---- */
document.addEventListener("click", async ev => {
  const t = ev.target.closest("[data-act]"); if (!t || !/^(ph-|upl-|lb-)/.test(t.dataset.act)) return;
  if (t.dataset.act === "lb-close" && ev.target.closest("[data-stop]") && t.classList.contains("scrim")) return;
  const id = t.dataset.id, u = S.ui.upl;
  switch (t.dataset.act){
    case "ph-tab": S.ui.phTab = t.dataset.k; render(); break;
    case "ph-filter": S.ui.phFilter = t.dataset.k || ""; S.ui.phShow = PH_STEP; render(); window.scrollTo(0, 0); break;
    case "ph-more": S.ui.phShow = (S.ui.phShow || PH_STEP) + PH_STEP; render(); break;
    case "ph-open": { const pl_ = t.closest("[data-list]"); if (pl_){ openPhoto(id, pl_.dataset.list.split(",")); break; }
      const g = t.closest(".ph-grid, .ph-strip"); const list = g ? [...g.querySelectorAll("[data-act=ph-open]")].map(b => b.dataset.id) : null; openPhoto(id, list); break; }
    case "ph-react": await toggleReact(id, t.dataset.k); if (S.ui.lb) drawLightbox(); break;
    case "ph-untag": await untagMe(id); drawLightbox(); break;
    case "ph-flag": await flagPhoto(id); break;
    case "ph-del": if (S.ui.confirm !== "phd-" + id){ S.ui.confirm = "phd-" + id; drawLightbox(); break; } S.ui.confirm = null; await deletePhoto(id); break;
    case "lb-close": S.ui.lb = null; S.ui.confirm = null; drawLightbox(); break;
    case "lb-go": lbGo(+t.dataset.d); break;
    case "upl-tag": if (!u) break; u.caption = (document.getElementById("upl-cap") || {}).value || u.caption;
      u.pids = u.pids.includes(id) ? u.pids.filter(x => x !== id) : [...u.pids, id]; render(); filterTags(); break;
    case "upl-old": if (!u) break; u.caption = (document.getElementById("upl-cap") || {}).value || u.caption; u.showOld = !u.showOld; render(); filterTags(); break;
    case "upl-go": await publishPhotos(); break;
    case "upl-cancel": S.ui.upl = null; render(); break;
  }
});
document.addEventListener("change", ev => {
  const t = ev.target;
  if (t.dataset.phupload !== undefined && t.files && t.files.length){ pickPhotos(t.files); t.value = ""; }
  if (t.id === "upl-ctx" && S.ui.upl){ S.ui.upl.caption = (document.getElementById("upl-cap") || {}).value || ""; S.ui.upl.ctx = t.value; render(); }
});

/* attend les photos (au plus ~2 s) avant de dessiner une story ou un visuel */
async function photosReady(){
  if (!feat("photos") || !canPlay()) return false;
  ensurePhotoSubs();
  for (let i = 0; i < 20 && !S.photosLoaded; i++) await new Promise(r => setTimeout(r, 100));
  return !!S.photosLoaded;
}
/* fond photo d'un visuel 1080×1920 : la photo en plein cadre, assombrie aux couleurs de l'équipe pour garder le texte lisible */
async function photoBackdrop(x, p, team, even){
  const img = await loadImg(await PhotoStore.url(p)); if (!img) return false;
  const r = Math.max(SW / img.width, SH / img.height), w = img.width * r, h = img.height * r;
  x.drawImage(img, (SW - w) / 2, (SH - h) * .3, w, h);
  const [a, b] = TEAM_COL[team] || ["#2a2610", "#0f0f0d"], g = x.createLinearGradient(0, 0, 0, SH);
  if (even){ g.addColorStop(0, b + "A6"); g.addColorStop(.55, b + "BF"); g.addColorStop(1, b + "F2"); }   // texte sur toute la hauteur
  else { g.addColorStop(0, b + "66"); g.addColorStop(.3, b + "26"); g.addColorStop(.52, b + "B3"); g.addColorStop(1, b + "F5"); }   // texte en bas
  x.fillStyle = g; x.fillRect(0, 0, SW, SH);
  return true;
}

/* ---- récompenses de la galerie (avec le lot gamification) ----
   Cartes « bonus » : 📸 Star des tribunes (tagué·e sur des photos), 📷 Paparazzi (photos publiées), 🏆 En couverture (sur la photo du mois).
   Elles ne comptent pas pour le cadre shiny (qui reste sportif) : c'est une collection à part.
   🌟 Star du mois : le joueur le plus photographié du mois dernier porte un cadre « flash » pendant tout le mois suivant. */
const ymOf = t => new Date(t).toISOString().slice(0, 7);
let phMemo = null;
function photoMonths(){
  const ps = S.photos || [], rs = S.photoReacts || [];
  if (phMemo && phMemo.ps === ps && phMemo.rs === rs) return phMemo.v;
  const cur = ymOf(Date.now()), by = {};
  for (const p of ps){ const ym = ymOf(p.at); (by[ym] ||= []).push(p); }
  const v = {};
  for (const [ym, list] of Object.entries(by)){
    if (ym >= cur) continue;   // le mois en cours n'est pas encore joué
    const top = [...list].sort((a, b) => reactsOf(b.id).n - reactsOf(a.id).n || a.at - b.at)[0];
    const tags = {}; for (const p of list) for (const id of p.pids || []) if (S.players[id]) tags[id] = (tags[id] || 0) + 1;
    const star = Object.entries(tags).sort((a, b) => b[1] - a[1])[0];
    v[ym] = {top:top && reactsOf(top.id).n ? top : null, star:star && star[1] >= 2 ? star[0] : null, starN:star ? star[1] : 0};
  }
  phMemo = {ps, rs, v}; return v;
}
function photoCount(pid, key){
  if (!feat("photos") || !S.photosLoaded) return 0;
  const ps = S.photos || [];
  if (key === "phTag") return ps.filter(p => (p.pids || []).includes(pid)).length;
  if (key === "phShot") return ps.filter(p => p.byPid === pid).length;
  if (key === "phCover") return Object.values(photoMonths()).filter(x => x.top && (x.top.pids || []).includes(pid)).length;
  return 0;
}
const lastYm = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return ymOf(d); };
const starOfMonth = () => feat("photos") && S.photosLoaded ? ((photoMonths()[lastYm()] || {}).star || null) : null;
function starBanner(){
  const pid = starOfMonth(); if (!pid) return "";
  const m = photoMonths()[lastYm()];
  return `<a class="section ph-star" href="#joueur-${pid}"><span class="ph-star-pic${FRAME_CLS.star}">${pl(pid).photo ? `<img src="${esc(pl(pid).photo)}" alt="">` : esc(initials(pl(pid).name))}</span>
    <div><small>🌟 Star de la galerie · ${esc(ymLabel(lastYm()))}</small><b>${esc(pl(pid).name)}</b><span>${m.starN} photos en un mois : cadre « flash » jusqu'à la fin du mois !</span></div></a>`;
}

/* ---- archives : les photos historiques du site du club (handballclublille.fr), à part du fil et des classements ----
   Index dans config/archive (items : id, src d'origine, page, w, h, titre) ; images rangées comme les photos de la galerie
   (photoData/{id} en grand, photoData/{id}_t en miniature). Elles servent aussi de fond aux visuels à partager. */
const ARC_THUMBS = {};
function archiveItem(id){
  const a = (S.archive || []).find(x => x.id === id); if (!a) return null;
  return {id:a.id, store:"inline", thumb:ARC_THUMBS[a.id] || "", by:"Site du club", caption:a.title || "", pids:[], at:a.at || 0, archive:true, w:a.w, h:a.h};
}
let arcLoading = false;
async function loadArchiveThumbs(){
  if (arcLoading || !canPlay()) return; arcLoading = true;
  for (const a of S.archive || []){
    if (ARC_THUMBS[a.id]) continue;
    try { const d = await Store.get("photoData", a.id + "_t"); if (d) ARC_THUMBS[a.id] = d.data; } catch(e){}
  }
  arcLoading = false; safeRender();
}
const ARC_PAGES = {"/phototheque/":"Photothèque", "/le-hbcl-au-tournoi-de-genech/":"Tournoi de Genech", "/a-propos-de/":"À propos", "/contact/":"Contact", "/infos_pratiques/":"Infos pratiques"};
function archiveView(){
  const items = S.archive || []; if (!items.length) return `<div class="empty">Pas encore d'archives.</div>`;
  if (items.some(a => !ARC_THUMBS[a.id])) loadArchiveThumbs();
  const groups = {}; for (const a of items) (groups[a.page] ||= []).push(a);
  return `<p class="muted" style="margin:12px 0">Les photos historiques du site du club. Elles ne comptent pas dans le fil ni les classements, mais servent de fond aux visuels à partager.</p>`
    + Object.entries(groups).map(([pg, list]) => `<section class="ph-group"><h3>🗂️ ${esc(ARC_PAGES[pg] || pg)} <small class="muted">${list.length} photo${list.length > 1 ? "s" : ""}</small></h3>
      <div class="ph-strip arc">${list.map(a => `<button class="ph-img" data-act="ph-open" data-id="${a.id}">${ARC_THUMBS[a.id] ? `<img src="${ARC_THUMBS[a.id]}" alt="${esc(a.title || "")}" loading="lazy">` : `<span class="arc-ph"></span>`}</button>`).join("")}</div></section>`).join("");
}
/* une photo d'archive au hasard (stable dans la journée) pour un visuel, de préférence au format paysage ou portrait selon le besoin */
function archivePick(seed){
  const items = (S.archive || []).filter(a => a.w && a.h); if (!items.length || !canPlay()) return null;
  const a = items[hashStr(String(seed) + todayIso()) % items.length]; return archiveItem(a.id);
}

/* point rouge sur l'onglet « Photos » : il y a des photos plus récentes que ta dernière visite de la galerie.
   Une seule lecture par chargement du site (la photo la plus récente), pour ménager le quota gratuit. */
let phNewChecked = false;
const phSeen = () => { try { return +localStorage.getItem("hbcl-ph-seen") || 0; } catch(e){ return 0; } };
async function checkNewPhotos(){
  if (phNewChecked || !feat("photos") || !canPlay() || !Store.fb) return; phNewChecked = true;
  try {
    const {fs, db} = Store.fb;
    const snap = await fs.getDocs(fs.query(fs.collection(db, "photos"), fs.orderBy("at", "desc"), fs.limit(1)));
    S.phLast = snap.docs.length ? (snap.docs[0].data().at || 0) : 0;
  } catch(e){ return; }
  galDot();
}
function galDot(){
  const a = document.getElementById("navGal"); if (!a) return;
  const last = Math.max(S.phLast || 0, ((S.photos || [])[0] || {}).at || 0);
  if (S.route.view === "galerie" && last > phSeen()){ try { localStorage.setItem("hbcl-ph-seen", String(last)); } catch(e){} }
  const on = feat("photos") && canPlay() && last > phSeen();
  a.classList.toggle("has-new", on); on ? a.setAttribute("title", "Nouvelles photos !") : a.removeAttribute("title");
}
