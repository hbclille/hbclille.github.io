/* HBCL · Gestion des accès (admin), copie des données en version test, photos */
"use strict";
function playerOpts(sel, onlyFree){
  const linked = new Set(AUTH.links.map(l => l.pid));
  return `<option value="">— aucune fiche —</option>` + playersArr().filter(p => p.active !== false && (!onlyFree || !linked.has(p.id) || p.id === sel)).map(p => `<option value="${p.id}" ${sel === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("");
}
/* version de test : recopier les données publiques du vrai site (joueurs, matchs, actions, réglages) dans la base de test */
async function copyFromProd(){
  const F = Store.fb, W = window.HBCL_FB; if (!W || !W.IS_DEV || !isAdmin()) return;
  const app = W.initializeApp(W.prodConfig, "prod-read-" + Date.now()), pdb = F.fs.getFirestore(app);
  let n = 0;
  try {
    for (const c of ["players", "matches", "events", "config"]){
      const snap = await F.fs.getDocs(F.fs.collection(pdb, c));
      let batch = F.fs.writeBatch(F.db), k = 0;
      for (const d of snap.docs){ batch.set(F.fs.doc(F.db, c, d.id), d.data()); k++; n++; if (k >= 400){ await batch.commit(); batch = F.fs.writeBatch(F.db); k = 0; } }
      if (k) await batch.commit();
      toast(`${c} : ${snap.size} copiés`);
    }
    toast(`✓ ${n} éléments recopiés depuis le vrai site`);
  } catch(e){ console.error(e); toast("Copie interrompue : " + (e.code || e.message)); }
  finally { try { await W.deleteApp(app); } catch(e){} }
}
/* confidentialité : les anciennes dates de naissance complètes sont remplacées par l'année seule (une fois, par un admin) */
let birthMigrated = false;
async function migrateBirths(){
  if (birthMigrated || !isAdmin() || !Store.fb) return;
  const todo = Object.entries(S.players).filter(([, p]) => p.birth); if (!Object.keys(S.players).length) return;
  birthMigrated = true;
  for (const [id, p] of todo){ const x = {...strip(p), birthYear:birthYearOf(p)}; delete x.birth; try { await Store.put("players", id, x); } catch(e){} }
}
function viewAccess(){
  const eds = AUTH.editors, reqs = AUTH.requests, links = AUTH.links;
  const edSet = new Set(eds.map(e => e.id));
  // comptes en difficulté : e-mail jamais validé, ou validé mais sans demande, sans fiche reliée et sans rôle
  const linked = new Set((links || []).map(l => l.id)), reqSet = new Set((reqs || []).map(r => r.id)), adm = new Set((AUTH.admins || []).map(a => a.id));
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };
  const picky = e => /@(yahoo|ymail|laposte|hotmail|outlook|live|msn|orange|wanadoo|free|sfr|neuf|aol)\./i.test(e);
  const stuck = (AUTH.signups || []).filter(x => x.email && x.email !== String((Store.fb || {}).ADMIN_EMAIL || "").toLowerCase()
      && (!x.verified || (!reqSet.has(x.email) && !linked.has(x.email) && !edSet.has(x.email) && !adm.has(x.email))))
    .sort((a, b) => (b.last || 0) - (a.last || 0));
  const helpMail = x => `mailto:${encodeURIComponent(x.email)}?subject=${encodeURIComponent("Ton compte sur le site du HBCL")}&body=${encodeURIComponent(x.verified
    ? `Salut ! Ton e-mail est bien validé sur ${PUBLIC_HOST}, mais ta demande d'accès n'est pas encore partie. Connecte-toi, va dans « Mon compte » et remplis le petit formulaire (équipe, poste) pour que je puisse relier ta fiche joueur.\n\nJules`
    : `Salut ! Ton compte sur ${PUBLIC_HOST} est créé mais ton e-mail n'est pas encore validé. Regarde dans tes spams / courrier indésirable : l'e-mail vient de noreply@hbcl-stats.firebaseapp.com. ${(S.ui.stuckSent || {})[x.email] ? "Je viens aussi de t'envoyer un lien pour choisir un mot de passe : en t'en servant, ton e-mail sera validé." : "Connecte-toi puis « Renvoyer l'e-mail », ou utilise « Mot de passe oublié ? » : choisir un nouveau mot de passe valide aussi ton e-mail."} Si rien n'arrive, recrée un compte avec une adresse Gmail.\n\nJules`)}`;
  const stuckBlock = `<div class="section" id="stuck"><h3>🆘 Comptes en difficulté${stuck.length ? ` · <span style="color:#E5322D">${stuck.length}</span>` : ""}</h3>
    <p class="muted" style="font-size:13px;margin:0 0 10px">Les personnes qui ont créé un compte mais n'ont pas validé leur e-mail, ou qui l'ont validé sans envoyer de demande. Mis à jour à chacune de leurs connexions.</p>
    ${stuck.length ? `<div class="stack" style="gap:8px">${stuck.map(x => `<div class="form stuckrow"><div class="row">
        <b>${esc(x.name || x.email.split("@")[0])}</b><span class="muted">${esc(x.email)}</span>
        <span class="chip ${x.verified ? "" : "l"}">${x.verified ? "E-mail validé, pas de demande" : "E-mail pas validé"}</span>
        ${!x.verified && picky(x.email) ? `<span class="chip" title="Ces messageries rangent souvent l'e-mail de validation en spam">⚠️ boîte qui filtre</span>` : ""}
        <span class="sp muted" style="font-size:12px">créé ${x.created ? ago(x.created) : "?"} · vu ${x.last ? ago(x.last) : "?"}${x.resent ? ` · ${x.resent} renvoi${x.resent > 1 ? "s" : ""}` : ""}</span></div>
      <div class="row">${!x.verified ? `<button class="btn small primary" data-act="stuck-resend" data-id="${esc(x.email)}" title="Envoie le lien « choisir un mot de passe » : en s'en servant, la personne valide aussi son e-mail">Renvoyer un lien de validation</button>` : ""}
        ${(S.ui.stuckSent || {})[x.email] ? `<span class="chip">✓ lien envoyé à ${new Date(S.ui.stuckSent[x.email]).toLocaleTimeString("fr-FR", {hour:"2-digit", minute:"2-digit"})}</span>` : ""}
        <a class="btn small ${x.verified ? "primary" : ""}" href="${helpMail(x)}">Lui écrire</a><button class="btn small" data-act="stuck-del" data-id="${esc(x.email)}">Retirer de la liste</button></div></div>`).join("")}</div>`
      : `<div class="empty">Personne n'est bloqué pour l'instant 👍</div>`}</div>`;
  const reqBlock = `<div class="section"><h3>Demandes de compte${reqs.length ? ` · <span style="color:#E5322D">${reqs.length}</span>` : ""}</h3>
    ${reqs.length ? `<div class="stack" style="gap:10px">${reqs.map(r => `<div class="form req" data-email="${esc(r.id)}">
      <div class="row"><b>${esc(r.name || "Sans nom")}</b><span class="muted">${esc(r.id)}</span><span class="sp muted" style="font-size:12px">${r.at ? new Date(r.at).toLocaleDateString("fr-FR") : ""}</span></div>
      <div class="muted" style="font-size:13px">${r.team ? esc(teamName(r.team, curSeason())) : "Équipe à définir"} · ${sexLabel(r.sex || "H")}${r.poste ? " · " + esc(r.poste) : ""}${r.claim ? ` · dit être <b>${esc(pl(r.claim).name)}</b> dans l'effectif` : " · nouvelle fiche demandée"}</div>
      <div class="fgrid"><label class="f">Sa fiche joueur<select data-reqpid><option value="__new" ${r.claim || guessPid(r.name) ? "" : "selected"}>➕ Créer sa fiche « ${esc(r.name || r.id)} »</option>${playerOpts(r.claim || guessPid(r.name), true).replace('<option value="">— aucune fiche —</option>', '<option value="">— aucune fiche —</option>')}</select></label>
        <label class="f">Rôle${roleSel("data-reqrole", "player")}</label></div>
      <div class="row"><button class="btn primary small" data-act="req-ok" data-id="${esc(r.id)}">Valider</button><button class="btn small ${S.ui.confirm === "rq-" + r.id ? "danger" : ""}" data-act="req-no" data-id="${esc(r.id)}">${S.ui.confirm === "rq-" + r.id ? "Confirmer le refus" : "Refuser"}</button></div>
    </div>`).join("")}</div>` : `<div class="empty">Aucune demande en attente. Quand quelqu'un crée un compte sur le site, sa demande apparaît ici.</div>`}</div>`;
  const admins = AUTH.admins || [], adSet = new Set(admins.map(a => a.id));
  const me = ((AUTH.user || {}).email || "").toLowerCase();
  const people = [...new Set([me, ...admins.map(a => a.id), ...eds.map(e => e.id), ...links.map(l => l.id)].filter(Boolean))].sort((a, b) => (b === me) - (a === me) || a.localeCompare(b));
  const roleOf = em => { if (adSet.has(em)) return "admin"; const e = eds.find(x => x.id === em); return e ? (e.role === "captain" && e.team ? "captain:" + e.team : "editor") : "player"; };
  const pplBlock = `<div class="section"><h3>Comptes · ${people.length}</h3>
    ${people.length ? `<div class="tablewrap"><table><thead><tr><th>Compte</th><th>Fiche joueur</th><th>Rôle</th><th></th></tr></thead><tbody>
    ${people.map(em => { const l = links.find(x => x.id === em), e = eds.find(x => x.id === em) || admins.find(x => x.id === em);
      return `<tr><td class="name" style="text-align:left">${esc((e && e.name) || (l && l.name) || "")}<div class="muted" style="font-size:12px;font-weight:400">${esc(em)}</div></td>
      <td><select class="possel" data-linkfor="${esc(em)}">${playerOpts(l && l.pid, true)}</select></td>
      <td>${em === me ? (AUTH.super ? "Administrateur principal" : "Admin (toi)") : roleOf(em) === "admin" && !isSuper() ? "Admin" : roleSel(`class="possel" data-rolefor="${esc(em)}"`, roleOf(em))}</td>
      <td>${em === me ? "" : `<div class="row" style="justify-content:flex-end"><button class="btn small" data-act="invite-again" data-id="${esc(em)}">Renvoyer l'e-mail</button>
      <button class="btn small ${S.ui.confirm === "ed-" + em ? "danger" : ""}" data-act="del-account" data-id="${esc(em)}">${S.ui.confirm === "ed-" + em ? "Confirmer" : "Retirer"}</button></div>`}</td></tr>`; }).join("")}
    </tbody></table></div>` : `<div class="empty">Personne d'autre que toi pour l'instant.</div>`}</div>`;
  const ideas = AUTH.ideas || [], nNew = ideas.filter(i => !i.status || i.status === "new").length;
  const IST = {new:"Nouvelle", wip:"En cours", done:"Faite", no:"Pas retenue"};
  const ideaBlock = `<div class="section" id="ideas"><h3>💡 Boîte à idées${nNew ? ` · <span style="color:#E5322D">${nNew} nouvelle${nNew > 1 ? "s" : ""}</span>` : ""}</h3>
    ${ideas.length ? `<div class="stack" style="gap:10px">${ideas.map(i => `<div class="form idea ${i.status || "new"}">
      <div class="row"><b>${esc(i.name || "Anonyme")}</b>${i.email ? `<a class="muted" href="mailto:${esc(i.email)}">${esc(i.email)}</a>` : ""}<span class="sp muted" style="font-size:12px">${i.at ? new Date(i.at).toLocaleString("fr-FR", {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"}) : ""}${i.page ? " · depuis " + esc(i.page) : ""}</span></div>
      <div style="white-space:pre-wrap;line-height:1.5">${esc(i.text || "")}</div>
      <div class="row"><div class="seg">${Object.entries(IST).map(([k, l]) => `<button data-act="idea-st" data-id="${esc(i.id)}" data-st="${k}" aria-pressed="${(i.status || "new") === k}">${l}</button>`).join("")}</div>
        <button class="btn small sp ${S.ui.confirm === "id-" + i.id ? "danger" : ""}" data-act="idea-del" data-id="${esc(i.id)}">${S.ui.confirm === "id-" + i.id ? "Confirmer" : "Supprimer"}</button></div>
    </div>`).join("")}</div>` : `<div class="empty">Aucune idée pour l'instant. Le bouton « 💡 Une idée ? » est en bas à droite de toutes les pages.</div>`}</div>`;
  const devBlock = window.HBCL_FB && window.HBCL_FB.IS_DEV ? `<div class="section derbyhint" style="border-color:#7C3AED;background:color-mix(in srgb,#7C3AED 12%,var(--surface))"><h3 style="margin:0 0 6px">🧪 Version test : données</h3>
    <p style="margin:0 0 8px">Recopie ici les joueurs, matchs, actions et réglages du vrai site, pour tester sur du réaliste. Ça remplace les données de test du même nom ; le vrai site n'est jamais modifié. Les comptes et les accès restent propres à la version test.</p>
    <button class="btn primary" data-act="copy-prod">Recopier les données du vrai site</button></div>` : "";
  const roles = `<p class="muted" style="max-width:68ch">Tout le monde peut consulter les stats sans compte. Un <b>Joueur</b> modifie seulement sa propre fiche. Un <b>Liveur</b> saisit les matchs en direct. Un <b>Capitaine</b> (deux par équipe) prépare les matchs de son équipe et fait les compositions, en plus de la saisie. Un <b>Admin</b> fait tout, y compris valider les comptes${isSuper() ? " ; toi seul peux nommer un admin" : ""}.</p>`;
  const invBlock = `<div class="section"><h3>Créer un compte</h3>
  <form class="form" id="invform">
    <div class="fgrid">
      <label class="f">Prénom ou surnom<input id="inv-name" required placeholder="ex. Titi"></label>
      <label class="f">E-mail<input id="inv-email" type="email" required placeholder="prenom@exemple.fr"></label>
      <label class="f">Sa fiche joueur<select id="inv-pid">${playerOpts("", true)}</select></label>
      <label class="f">Rôle${roleSel('id="inv-role"', "player")}</label>
    </div>
    <div><button class="btn primary" type="submit">Créer le compte et envoyer l'invitation</button></div>
  </form></div>`;
  // sous-menus : une thématique à la fois, plus besoin de tout faire défiler
  const tabs = [
    ["comptes", "👥 Comptes", reqs.length + stuck.length, () => reqBlock + stuckBlock + invBlock + pplBlock + roles],
    ...(typeof actConsole === "function" && feat("activite") ? [["connexions", "📊 Connexions", 0, () => actConsole()]] : []),
    // la feuille de route vit sur le site de test (une seule liste, un seul endroit pour les notes) ; ici, juste le lien
    ["route", "🗺️ Feuille de route", 0, () => typeof roadmapBlock === "function" && ON_TEST ? roadmapBlock()
      : `<div class="section"><h3>🗺️ Feuille de route</h3><p class="muted" style="max-width:62ch">Les nouveautés en préparation, ce qui leur manque et leur ordre de sortie se suivent sur le site de test, là où on les essaie.</p>
         <a class="btn primary" href="https://hbclille.github.io/dev/#acces" target="_blank" rel="noopener">Ouvrir la feuille de route (site de test)</a></div>`],
    ["idees", "💡 Idées", nNew, () => ideaBlock],
    ["reglages", "⚙️ Réglages", 0, () => devBlock + (legacyAccess().split("<!--tail-->")[1] || "")]];
  let cur = S.ui.admTab || (() => { try { return localStorage.getItem("hbcl-admtab"); } catch(e){ return null; } })() || "comptes";
  if (!tabs.some(t => t[0] === cur)) cur = "comptes";
  const tab = tabs.find(t => t[0] === cur);
  return `<div class="eyebrow">Administration</div><h1>Admin</h1>
  <nav class="admtabs" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" aria-selected="${k === cur}" data-act="adm-tab" data-tab="${k}">${l}${n ? ` <i class="badge">${n}</i>` : ""}</button>`).join("")}</nav>
  ${tab[3]()}`;
}
function legacyAccess(){
  const eds = AUTH.editors;
  return `<div class="eyebrow">Administration</div><h1>Accès à la saisie</h1>
  <p class="muted" style="max-width:62ch">Ajoute l'e-mail d'une personne : elle reçoit un e-mail pour choisir son mot de passe, puis elle peut saisir les matchs. Tout le monde peut consulter les stats sans compte.</p>
  <form class="form" id="invform" style="margin-top:12px">
    <div class="fgrid">
      <label class="f">Prénom ou surnom<input id="inv-name" required placeholder="ex. Titi"></label>
      <label class="f">E-mail<input id="inv-email" type="email" required placeholder="prenom@exemple.fr"></label>
    </div>
    <div><button class="btn primary" type="submit">Donner l'accès et envoyer l'invitation</button></div>
  </form>
  <div class="section"><h3>${eds.length} personne${eds.length > 1 ? "s" : ""} autorisée${eds.length > 1 ? "s" : ""} (en plus de toi)</h3>
  ${eds.length ? `<div class="tablewrap"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Ajouté le</th><th></th></tr></thead><tbody>
    ${eds.map(e => `<tr><td class="name">${esc(e.name || "")}</td><td style="text-align:left">${esc(e.id)}</td><td>${e.addedAt ? new Date(e.addedAt).toLocaleDateString("fr-FR") : ""}</td>
      <td><div class="row" style="justify-content:flex-end"><button class="btn small" data-act="invite-again" data-id="${esc(e.id)}">Renvoyer l'e-mail</button>
      <button class="btn small ${S.ui.confirm === "ed-" + e.id ? "danger" : ""}" data-act="del-editor" data-id="${esc(e.id)}">${S.ui.confirm === "ed-" + e.id ? "Confirmer" : "Retirer l'accès"}</button></div></td></tr>`).join("")}
  </tbody></table></div>` : `<div class="empty">Personne d'autre que toi pour l'instant.</div>`}</div>
  <!--tail--><div class="section"><h3>Diffusion vidéo en direct</h3>
    <p class="muted" style="margin:0 0 10px">Nom de la chaîne Twitch : pendant un match, le lecteur vidéo apparaît en haut de l'onglet Direct. Laisse vide pour ne rien afficher.</p>
    <form class="form" id="siteform"><div class="row"><label class="f" style="flex:1 1 220px">Chaîne Twitch<input id="tw-chan" value="${esc((S.site || {}).twitch || "")}" placeholder="ex. hbcl_lille"></label>
      <button class="btn primary" type="submit" style="align-self:flex-end">Enregistrer</button></div>
      <p class="muted" style="font-size:12px;margin:0">Score incrusté dans la vidéo : ajoute dans Streamlabs ou OBS une source « page web » avec <a href="overlay.html?bg=1" target="_blank">overlay.html</a> (1920×1080).</p></form>
  </div>
  <div class="section"><h3>Noms des équipes par saison</h3>
    <p class="muted" style="margin:0 0 10px">Les deux équipes du club gardent leur place (Lille 1 et Lille 2) d'une saison à l'autre, avec leurs stats. Seul le nom affiché change. Une saison sans nom reprend celui de la saison d'avant.</p>
    <form class="form" id="teamsform">
      <div class="row"><label class="f" style="flex-direction:row;align-items:center;gap:8px">Saison <select id="tn-season" style="border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:8px">${teamSeasons().map(x => `<option value="${x}" ${tnSeason() === x ? "selected" : ""}>${x.replace("-", "–")}</option>`).join("")}</select></label></div>
      <div class="fgrid">${TEAMS.map(t => `<label class="f">${t.slot}<input id="tn-${t.id}" value="${esc(teamName(t.id, tnSeason()))}" required></label>`).join("")}</div>
      <div><button class="btn primary" type="submit">Enregistrer les noms pour ${tnSeason().replace("-", "–")}</button></div>
    </form>
  </div>`;
}
const teamSeasons = () => { const [a, b] = curSeason().split("-").map(Number); return [...new Set([`${a + 1}-${b + 1}`, ...seasonsList(), ...Object.keys(S.teamCfg || {})])].sort().reverse(); };
const tnSeason = () => S.ui.tnSeason || curSeason();
async function saveTeamNames(){
  const sn = tnSeason(), names = {};
  for (const t of TEAMS){ const v = (document.getElementById("tn-" + t.id).value || "").trim(); if (v) names[t.id] = v; }
  const all = {...(S.teamCfg || {}), [sn]:names};
  try { await Store.put("config", "teams", {seasons:all}); toast("Noms enregistrés pour " + sn.replace("-", "–")); } catch(e){}
}
/* Photo du joueur : réduite dans le navigateur (portrait 360×450 en JPEG, ~30 Ko) puis enregistrée dans sa fiche. */
async function savePhoto(pid, file){
  try {
    toast("Préparation de la photo…");
    const bmp = await createImageBitmap(file, {imageOrientation:"from-image"}).catch(() => null);
    const src = bmp || await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    const W = 360, H = 450, sw = src.width, sh = src.height, r = Math.max(W / sw, H / sh);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"); g.fillStyle = "#16150F"; g.fillRect(0, 0, W, H);
    // recadrage en portrait, en gardant le haut de l'image (les visages)
    const dw = sw * r, dh = sh * r; g.drawImage(src, (W - dw) / 2, Math.min(0, (H - dh) * 0.25), dw, dh);
    let q = 0.82, url = c.toDataURL("image/jpeg", q);
    while (url.length > 120000 && q > 0.4){ q -= 0.1; url = c.toDataURL("image/jpeg", q); }
    const pp = {...strip(S.players[pid]), photo:url};
    await Store.put("players", pid, pp, {self:PUB && isSelf(pid)}); toast("Photo enregistrée");
  } catch(e){ if (!(e && e.message === "ro")) toast("Impossible de lire cette image. Essaie une autre photo."); }
}
function knownAccounts(){
  const m = {};
  if (AUTH.user && AUTH.user.email){ const me = AUTH.user.email.toLowerCase(); m[me] = {email:me, name:"moi", pending:false}; }
  for (const r of AUTH.requests || []) m[r.id] = {email:r.id, name:r.name, pending:true};
  for (const x of [...(AUTH.admins || []), ...(AUTH.editors || []), ...(AUTH.links || [])]) m[x.id] = {...(m[x.id] || {}), email:x.id, name:(m[x.id] || {}).name || x.name, pending:false};
  return Object.values(m).sort((a, b) => a.email.localeCompare(b.email));
}
function accountSel(pid){
  const cur = (AUTH.links || []).find(l => l.pid === pid);
  const linked = new Set((AUTH.links || []).map(l => l.id));
  const opts = knownAccounts().filter(a => !linked.has(a.email) || (cur && cur.id === a.email));
  return `<select class="possel" data-acctfor="${pid}" aria-label="Compte relié"><option value="">— aucun compte —</option>${opts.map(a => `<option value="${esc(a.email)}" ${cur && cur.id === a.email ? "selected" : ""}>${esc(a.email)}${a.name ? " (" + esc(a.name) + ")" : ""}${a.pending ? " · demande" : ""}</option>`).join("")}</select>`;
}
function guessPid(name){ const n = (name || "").trim().toLowerCase(); if (!n) return ""; const p = playersArr().find(p => p.name.toLowerCase() === n); return p ? p.id : ""; }
async function setLink(email, pid, name){
  const {fs, db} = Store.fb;
  for (const l of AUTH.links.filter(l => l.pid === pid && l.id !== email && pid)) await fs.deleteDoc(fs.doc(db, "links", l.id));
  if (pid) await fs.setDoc(fs.doc(db, "links", email), {pid, name:name || (S.players[pid] || {}).name || "", at:Date.now()});
  else await fs.deleteDoc(fs.doc(db, "links", email));
}
async function setRole(email, role, name){
  const {fs, db} = Store.fb;
  if (role === "admin" && !isSuper()) throw {code:"permission-denied"};
  if (isSuper()){ if (role === "admin") await fs.setDoc(fs.doc(db, "admins", email), {name:name || "", email, addedAt:Date.now()}); else if ((AUTH.admins || []).some(a => a.id === email)) await fs.deleteDoc(fs.doc(db, "admins", email)); }
  await setEditor(email, role !== "player", name, role);
}
async function setEditor(email, on, name, role){
  const {fs, db} = Store.fb;
  const extra = role && role.startsWith("captain:") ? {role:"captain", team:role.slice(8)} : {role:"liveur"};
  if (on) await fs.setDoc(fs.doc(db, "editors", email), {name:name || "", email, addedAt:Date.now(), ...extra});
  else await fs.deleteDoc(fs.doc(db, "editors", email));
}
async function inviteEditor(name, email){
  const FB = Store.fb; email = email.trim().toLowerCase();
  if (email === String(FB.ADMIN_EMAIL).toLowerCase()){ toast("C'est déjà ton compte administrateur."); return; }
  try {
    const role = ($("#inv-role") || {}).value || "editor", pid = ($("#inv-pid") || {}).value || "";
    if (role === "player" && !pid){ toast("Choisis sa fiche joueur, ou donne-lui un rôle Liveur."); return; }
    await setRole(email, role, name.trim());
    if (pid) await setLink(email, pid, name.trim());
    // crée le compte avec un mot de passe jetable, sans déconnecter l'admin
    const sec = FB.initializeApp(FB.config, "invite-" + Date.now());
    const sa = FB.au.getAuth(sec);
    try { await FB.au.createUserWithEmailAndPassword(sa, email, randomPwd()); }
    catch(e){ if (!e || e.code !== "auth/email-already-in-use") throw e; }
    try { await FB.au.signOut(sa); } catch(e){}
    try { await FB.deleteApp(sec); } catch(e){}
    await FB.au.sendPasswordResetEmail(FB.auth, email);
    toast(`Accès donné : ${esc(name)} reçoit un e-mail pour choisir son mot de passe`);
    document.getElementById("invform").reset();
  } catch(e){ if (e && e.code && e.code.startsWith("auth/")) toast(authMsg(e)); else handleWriteError(e); }
}
