/* HBCL · Connexion et compte */
"use strict";
function viewLogin(){
  if (S.mode !== "cloud") return `<div class="eyebrow">Compte</div><h1>Connexion</h1><div class="empty" style="margin-top:16px"><b>Mode démo</b><span>La connexion sera disponible quand la base Firebase sera branchée.</span></div>`;
  const u = AUTH.user;
  if (u){
    const roleTxt = {admin:AUTH.super ? "Administrateur principal" : "Admin : saisie et gestion des accès", editor:AUTH.captain ? `Capitaine ${esc(teamName(AUTH.captain, curSeason()))} : compositions et saisie des matchs` : "Liveur : saisie des matchs en direct", viewer:AUTH.pid ? "Joueur : tu peux modifier ta fiche (photo, taille, poids…)" : AUTH.request ? "Demande envoyée : Jules doit la valider." : "Consultation seulement", pending:"E-mail pas encore validé"}[AUTH.role];
    return `<div class="eyebrow">Compte</div><h1>Mon compte</h1>
    <div class="form" style="margin-top:16px">
      <div><div class="eyebrow">Connecté avec</div><b style="font-size:18px">${esc(u.email)}</b><div class="muted" style="margin-top:4px">${roleTxt}</div></div>
      ${AUTH.role === "pending" ? `<p style="margin:0">Ouvre l'e-mail de validation, clique sur le lien, puis touche « J'ai validé ».</p>
        <p class="muted" style="margin:0;font-size:13px">Pas reçu ? Il vient de <b>noreply@hbcl-stats.firebaseapp.com</b> et arrive souvent dans les <b>spams / courrier indésirable</b> (surtout Yahoo, Hotmail, Outlook) : regarde là, attends 5 minutes, puis « Renvoyer l'e-mail ». Toujours rien ? Crée ton compte avec une adresse Gmail.</p>
        <div class="row"><button class="btn primary" data-act="recheck">J'ai validé mon e-mail</button><button class="btn" data-act="resend-verif">Renvoyer l'e-mail</button></div>` : ""}
      <div class="row">${AUTH.pid && S.players[AUTH.pid] ? `<a class="btn primary" href="#joueur-${AUTH.pid}">Voir mes stats</a>` : ""}${isAdmin() ? `<a class="btn" href="#acces">Gérer les accès</a>` : ""}${!PUB ? `<a class="btn" href="#accueil">Aller aux matchs</a><a class="btn" href="#kit">🎥 Kit live</a>` : ""}<button class="btn sp" data-act="logout">Se déconnecter</button></div>
      <p class="muted" style="font-size:12px;margin:8px 0 0">Tes données : <a href="#legal" data-act="legal-go" data-sec="privacy">ce qu'on garde et pourquoi</a> · <button class="linkbtn ${S.ui.confirm === "acct-del" ? "danger" : ""}" data-act="acct-del">${S.ui.confirm === "acct-del" ? "Confirmer : supprimer définitivement mon compte" : "Supprimer mon compte"}</button></p>
    </div>
    ${myProfileBlock()}
    ${AUTH.role !== "pending" ? `<div class="section"><h3>Changer mon mot de passe</h3>
      <form class="form" id="pwform" style="max-width:460px">
        <label class="f">Mot de passe actuel<input id="pw-old" type="password" autocomplete="current-password" required></label>
        <label class="f">Nouveau mot de passe<input id="pw-new" type="password" autocomplete="new-password" minlength="6" required></label>
        <label class="f">Confirme le nouveau<input id="pw-new2" type="password" autocomplete="new-password" minlength="6" required></label>
        <div class="row"><button class="btn primary" type="submit">Changer le mot de passe</button><button type="button" class="btn sp" data-act="forgot-me">Je l'ai oublié</button></div>
      </form></div>` : ""}`;
  }
  const mode = S.ui.loginMode || "in";
  return `<div class="eyebrow">Saisie des stats</div><h1>${mode === "up" ? "Créer mon compte" : "Connexion"}</h1>
  <p class="muted" style="max-width:60ch">Les stats sont consultables par tout le monde sans compte. Avec un compte, chaque joueur peut compléter sa propre fiche (photo, taille, poids…). La saisie des matchs est réservée aux personnes choisies par Jules.</p>
  <form class="form" id="loginform" style="max-width:${mode === "up" ? 640 : 460}px">
    ${mode === "up" ? `<label class="f">Prénom ou surnom<input id="lg-name" required placeholder="ex. Saucisse"></label>${reqFields()}` : ""}
    <label class="f">E-mail<input id="lg-email" type="email" autocomplete="email" required></label>
    <label class="f">Mot de passe<input id="lg-pwd" type="password" autocomplete="${mode === "up" ? "new-password" : "current-password"}" minlength="6" required></label>
    <div class="row"><button class="btn primary" type="submit">${mode === "up" ? "Créer mon compte" : "Se connecter"}</button>
      ${mode === "up" ? `<button type="button" class="btn sp" data-act="login-mode" data-mode="in">J'ai déjà un compte</button>` : `<button type="button" class="btn sp" data-act="forgot">Mot de passe oublié ?</button>`}</div>
    ${mode === "up" ? `<p class="muted" style="font-size:12px;margin:0">En créant un compte, tu acceptes que ton nom et tes stats apparaissent sur le site, et tu peux être filmé lors des matchs diffusés (tu peux t'y opposer à tout moment). Ton e-mail reste privé. <a href="#legal" data-act="legal-go" data-sec="privacy">Données personnelles</a>. Réservé aux 15 ans et plus.</p>` : ""}
    ${mode === "up" ? `<p class="muted" style="font-size:13px;margin:0">Après validation de ton e-mail, ta demande part à Jules : il crée ou relie ta fiche joueur dans la bonne équipe. Tu pourras ensuite ajouter ta photo, ta taille, etc.</p>` : `<p class="muted" style="font-size:13px;margin:0">Pas encore de compte ? <button type="button" class="linkbtn" data-act="login-mode" data-mode="up">Demander un compte</button></p>`}
  </form>`;
}
function myProfileBlock(){
  const p = AUTH.pid && S.players[AUTH.pid];
  if (AUTH.role === "pending") return "";
  if (!p){
    if (!PUB && !AUTH.request) return "";
    const rq = AUTH.request && typeof AUTH.request === "object" ? AUTH.request : null;
    return `<div class="section"><h3>Ma fiche joueur</h3>
      ${rq ? `<p class="muted" style="margin:0 0 8px">Ta demande est en attente de validation par Jules. Tu peux la corriger ci-dessous.</p>` : `<p class="muted" style="margin:0 0 8px">Ton compte n'est pas encore relié à une fiche. Dis-nous qui tu es : Jules validera.</p>`}
      <form class="form" id="reqform">
        <label class="f">Prénom ou surnom<input id="rq-name" required value="${esc((rq && rq.name) || "")}"></label>
        ${reqFields(rq || {})}
        <div><button class="btn primary" type="submit">${rq ? "Mettre à jour ma demande" : "Envoyer ma demande"}</button></div>
      </form></div>`;
  }
  return `<div class="section"><h3>Ma fiche joueur · ${esc(p.name)}</h3>
    <div class="pcardx" style="margin-top:0">
      <div class="photocol"><div class="photo" aria-label="Photo">${p.photo ? `<img src="${esc(p.photo)}" alt="Ma photo">` : `<span>${esc(initials(p.name))}</span><small>Ajoute ta photo</small>`}</div>
        <div class="photobtns">
          <label class="btn small primary">📷 Prendre une photo<input type="file" accept="image/*" capture="user" data-photo="${p.id}" hidden></label>
          <label class="btn small">Choisir une image<input type="file" accept="image/*" data-photo="${p.id}" hidden></label>
          ${p.photo ? `<button class="btn small ${S.ui.confirm === "ph-" + p.id ? "danger" : ""}" data-act="del-photo" data-id="${p.id}">${S.ui.confirm === "ph-" + p.id ? "Confirmer" : "Retirer la photo"}</button>` : ""}
        </div></div>
      <form class="form" id="meform" style="margin:0">
        <div class="fgrid">
          <label class="f">Numéro<input id="me-num" inputmode="numeric" value="${esc(p.num || "")}"></label>
          <label class="f">Poste${posteSel('id="me-poste"', p.poste || "")}</label>
          <label class="f">Année de naissance<input id="me-birth" type="number" inputmode="numeric" min="1940" max="${new Date().getFullYear()}" placeholder="ex. 1992" value="${esc(birthYearOf(p) || "")}"></label>
          <label class="f">Taille (cm)<input id="me-height" inputmode="numeric" value="${esc(p.height || "")}"></label>
          <label class="f">Poids (kg)<input id="me-weight" inputmode="numeric" value="${esc(p.weight || "")}"></label>
          <label class="f">Bras fort${handSel('id="me-hand"', p.hand || "")}</label>
        </div>
        <p class="muted" style="font-size:12px;margin:0">Tout est facultatif sauf ton nom. Ta fiche (photo, âge, taille, poids…) est <b>visible par tout le monde</b> sur le site : ne remplis que ce que tu veux bien montrer.</p>
        <div><button class="btn primary" type="submit">Enregistrer ma fiche</button></div>
      </form>
    </div></div>`;
}
async function changePwd(){
  const FB = Store.fb, u = FB.auth.currentUser, o = $("#pw-old").value, n = $("#pw-new").value, n2 = $("#pw-new2").value;
  if (n !== n2){ toast("Les deux nouveaux mots de passe ne sont pas identiques."); return; }
  if (n.length < 6){ toast("6 caractères minimum."); return; }
  try {
    await FB.au.reauthenticateWithCredential(u, FB.au.EmailAuthProvider.credential(u.email, o));
    await FB.au.updatePassword(u, n);
    $("#pwform").reset(); toast("Mot de passe changé");
  } catch(e){ toast(authMsg(e)); }
}
function reqFields(pre){
  pre = pre || {};
  const st = (k, v) => pre[k] === v ? "selected" : "";
  return `<div class="fgrid">
    <label class="f">Mon équipe<select id="rq-team"><option value="">Je ne sais pas encore</option>${TEAMS.map(t => `<option value="${t.id}" ${st("team", t.id)}>${esc(teamName(t.id, curSeason()))}</option>`).join("")}</select></label>
    <label class="f">Catégorie<select id="rq-sex">${sexOpts(pre.sex || "H")}</select></label>
    <label class="f">Mon poste${posteSel('id="rq-poste"', pre.poste || "")}</label>
    <label class="f">Déjà dans l'effectif ?<select id="rq-claim"><option value="">Non : créer ma fiche</option>${playersArr().filter(p => p.active !== false).map(p => `<option value="${p.id}" ${st("claim", p.id)}>Oui, je suis « ${esc(p.name)} »</option>`).join("")}</select></label>
  </div>`;
}
const readReqFields = () => ({team:($("#rq-team") || {}).value || "", sex:($("#rq-sex") || {}).value || "H", poste:($("#rq-poste") || {}).value || "", claim:($("#rq-claim") || {}).value || ""});
async function sendRequest(email, info){
  const FB = Store.fb, nm = (info.name || "").trim().slice(0, 40);
  const doc = {email, name:nm, at:Date.now(), team:info.team || "", sex:info.sex || "H", poste:info.poste || "", claim:info.claim || ""};
  await FB.fs.setDoc(FB.fs.doc(FB.db, "requests", email), doc);
  fetch(NOTIFY_URL, {method:"POST", headers:{"Content-Type":"application/json", Accept:"application/json"}, body:JSON.stringify({
    _subject:`HBCL Stats : demande de compte de ${nm || email}`, _template:"table", _captcha:"false",
    Nom:nm || "(non précisé)", Email:email, Equipe:doc.team ? teamName(doc.team, curSeason()) : "à définir", Poste:doc.poste || "–",
    Fiche:doc.claim ? "dit être « " + pl(doc.claim).name + " » dans l'effectif" : "nouvelle fiche à créer",
    Action:"Valide-la sur le site : Admin > Comptes", Lien:location.origin + location.pathname + "#acces"})}).catch(() => {});
  AUTH.request = doc;
}
async function forgotPwd(){
  const email = ($("#lg-email") || {}).value?.trim();
  if (!email){ toast("Écris d'abord ton e-mail, puis touche « Mot de passe oublié »."); return; }
  try { await Store.fb.au.sendPasswordResetEmail(Store.fb.auth, email); toast("E-mail envoyé pour choisir un nouveau mot de passe"); } catch(e){ toast(authMsg(e)); }
}
async function recheck(){
  const u = Store.fb.auth.currentUser; if (!u) return;
  try { await u.reload(); await u.getIdToken(true); await resolveRole(Store.fb.auth.currentUser); applyRole(); onRoute();
    toast(AUTH.role === "pending" ? "Pas encore validé : clique sur le lien de l'e-mail." : "Compte validé"); } catch(e){ toast(authMsg(e)); }
}
