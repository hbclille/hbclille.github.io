/* HBCL · Feuille de route (page Admin, admins) : où en est chaque nouveauté, ce qui manque, l'ordre de sortie proposé.
   La liste est tenue à jour par Claude dans ce fichier (ROADMAP) ; Jules y choisit l'ordre, ce sur quoi on travaille
   et peut laisser un mot par sujet : ces choix sont gardés dans config/roadmap (lisible par Claude, modifiable par les admins). */
"use strict";

const RM_STATUS = {
  prod:    {ic:"🟢", label:"En ligne"},
  ready:   {ic:"✅", label:"Prêt et testé"},
  totest:  {ic:"🧪", label:"Prêt, à tester"},
  blocked: {ic:"🔒", label:"Bloqué : accès manquant"},
  wip:     {ic:"🛠️", label:"En cours"},
  idea:    {ic:"💡", label:"Idée"},
};
/* mis à jour le 02/12/2026 */
const ROADMAP = [
  {id:"activite", title:"Fréquentation et 👑 Supporter du mois", status:"ready", lot:"activite",
   what:"Console de fréquentation (ici, plus haut), titre de Supporter du mois et sa carte.",
   missing:"Publier 2 règles Firebase en prod.", when:"Jeu. 3 déc. (sans annonce : les compteurs démarrent)"},
  {id:"photos", title:"📸 Galerie photo + archives", status:"prod", lot:"photos",
   what:"Photos de matchs et de soirées, fil en publications (photo seule en grand, mosaïque au-delà), tags, réactions, classements, archives du club, cartes 📸 📷 🏆.",
   missing:"", when:"En prod le 06/12 (règles publiées, 45 archives et photo Spider-Man recopiées)"},
  {id:"gamification", title:"🏆 Trophées, cartes secrètes, rétro du mois", status:"ready", lot:"gamification",
   what:"Trophées de chaque match, cartes « ? » à découvrir, cadres jusqu'au shiny, stories du mois.",
   missing:"Rien.", when:"Mer. 16 déc. (après les deux matchs)"},
  {id:"aide", title:"❓ Bulles d'aide", status:"prod", lot:"aide",
   what:"Visite guidée à la 1re visite de chaque page, bouton « ? » pour la revoir.",
   missing:"", when:"En prod le 06/12"},
  {id:"pronos", title:"🔮 Pronos et MVP du public (gros lot, plus tard)", status:"idea", lot:"pronos",
   what:"Pronostic du score avant le match, barème 5/3/1, vote du MVP du public pendant 48 h. Mis de côté le 03/12 : trop « nu » en l'état, on en fera un vrai gros lot.",
   missing:"À enrichir avant de sortir : vrais points qui comptent, classement des pronostiqueurs mis en valeur (saison, mois, récompense), annonce et teaser. Retiré de « Quoi de neuf ? » en attendant.", when:"Plus tard (pas de date)"},
  {id:"records", title:"📈 Records et jalons", status:"ready", lot:"records",
   what:"Records du club, jalons de carrière, course au meilleur buteur, cartes de carrière à chaque palier, titres sur la fiche (Vétéran, Buteur invétéré…).",
   missing:"Rien.", when:"Vers le 19 janv. (bilan de mi-saison)"},
  {id:"anciens", title:"🪦 Les anciens (joueurs partis du club)", status:"totest", lot:"anciens",
   what:"Sous-menu « Les anciens » dans l'Effectif : carte grisée et pierre tombale, fiche et compte gardés, bandeau sur la fiche, ancienne équipe gardée même si elle n'existe plus (ex. OnLilleFans), visuel « Ancien de … ». Prépare la saison 2027-2028.",
   missing:"Ton avis sur le ton (« Paix à leurs genoux »). À la sortie : recréer en prod la fiche d'essai de Juliette Bourgade (ancienne, partie en 2025-2026, avec sa photo ; fiche test pmx6nsr2ec0vkf).", when:"Avant la fin de saison (juin), ou plus tôt si quelqu'un part"},
  {id:"halloffame", title:"🏛️ Hall of Fame", lot:"halloffame",
   what:"Effectif > 🏛️ Hall of Fame : chaque saison, les membres élisent un ancien parmi 3 à 5 candidats choisis par les admins ; plaque dorée avec sa légende, bandeau doré et cadre or sur sa fiche.",
   status:"totest", missing:"Règle des votes (hofVotes) publiée en test le 03/12, à publier en prod à la sortie. À la sortie : recréer en prod la fiche de Stan « Francky » Toutain (ancien de OnLilleFans, photo de la fiche test pmx7fp86qsca0p) et sa plaque Hall of Fame 2026 « La moustache la plus redoutée du championnat. ». Sort avec ou après « Les anciens ».", when:"Fin de saison (juin) : élection à la fête du club"},
  {id:"partage-fix", title:"📲 Partager mes stats : corrections", status:"prod",
   what:"Sans équipe, le visuel prend les couleurs du club (plus de Lill'icoptère par défaut) ; initiales sans guillemets (« SF ») ; noms longs rapetissés au lieu d'être coupés.",
   missing:"", when:"En prod le 03/12"},
  {id:"youtube", title:"🎬 Robot YouTube (replay Twitch → match complet + résumé)", status:"blocked", lot:"youtube",
   what:"Un bouton sur le match ; le robot monte le résumé façon Mons (écran titre, tous les buts, feuille de stats, musique avec le live qui remonte quand ça s'anime), les miniatures, les chapitres et publie sur la chaîne.",
   missing:"Autoriser la chaîne avec le compte du club (téléphone de validation) ; recoller la clé Firebase en entier dans GitHub. Étapes : robot/MISE-EN-ROUTE.md.", when:"Dès que l'accès est fait"},
  {id:"overlay", title:"🎥 Netteté de l'overlay", status:"wip",
   what:"Le bandeau du score est flou dans le live : probablement agrandi par Streamlabs.",
   missing:"Le diagnostic est en prod depuis le 06/12 : au prochain live, ajouter « &diag=1 » à l'adresse de l'overlay et me donner le chiffre « rendu » affiché en bas à gauche (20 s).", when:"Au prochain live"},
  {id:"mails", title:"✉️ E-mails du site par la Gmail du club", status:"blocked",
   what:"Les e-mails de connexion partiraient de l'adresse du club (moins de spams).",
   missing:"Mot de passe d'application Gmail : il faut la validation 2FA sur le téléphone de ton ami.", when:"Quand tu as le téléphone"},
  {id:"appcheck", title:"🛡️ App Check (anti-abus)", status:"idea",
   what:"Empêche les robots d'écrire dans la base.", missing:"Clé reCAPTCHA + activation dans la console, ensemble.", when:"Plus tard"},
  {id:"photobank", title:"🖼️ Banque de photos pour les visuels", status:"idea",
   what:"Des photos variées pour les stories et annonces.", missing:"Tes photos (la galerie et les archives commencent à remplir ce rôle).", when:"Quand tu en as"},
  {id:"prochain", title:"Prochain match, partage, chat Twitch, logos", status:"prod",
   what:"Compte à rebours, agenda, visuels story, chat du direct, logos du classement.", missing:"", when:"Sortis les 1er et 2 déc."},
];

const rmCfg = () => (S.rmCfg || {});
function rmOrdered(){
  const order = rmCfg().order || [], pos = id => { const i = order.indexOf(id); return i < 0 ? 999 + ROADMAP.findIndex(r => r.id === id) : i; };
  return [...ROADMAP].sort((a, b) => (a.status === "prod") - (b.status === "prod") || pos(a.id) - pos(b.id));
}
async function rmSave(patch){
  const d = {...rmCfg(), ...patch, at:Date.now(), by:myName().slice(0, 40)}; delete d.id;
  try { await Store.put("config", "roadmap", d); }
  catch(e){ toast("Enregistrement refusé"); }
}
function roadmapBlock(){
  if (!isAdmin()) return "";
  const c = rmCfg(), list = rmOrdered(), live = list.filter(r => r.status !== "prod");
  const counts = Object.keys(RM_STATUS).map(k => [k, list.filter(r => r.status === k).length]).filter(([, n]) => n);
  return `<div class="section rm"><div class="row" style="align-items:center"><h3 style="margin:0">🗺️ Feuille de route</h3>
      <small class="muted sp">${counts.map(([k, n]) => `${RM_STATUS[k].ic} ${n}`).join(" · ")}</small></div>
    <p class="muted" style="font-size:13px;margin:6px 0 10px">Tout ce qui est en test ou en attente, avec ce qui manque et la date de sortie proposée.
      Range les sujets dans l'ordre que tu veux (↑ ↓), marque celui sur lequel on travaille (🎯) et laisse un mot : je le lis ici.</p>
    ${c.focus ? `<div class="rm-focus">🎯 On travaille sur : <b>${esc((ROADMAP.find(r => r.id === c.focus) || {}).title || c.focus)}</b></div>` : ""}
    <div class="rm-list">${list.map((r, i) => { const st = RM_STATUS[r.status], li = live.indexOf(r), note = (c.notes || {})[r.id] || "";
      return `<div class="rm-item s-${r.status}${c.focus === r.id ? " focus" : ""}">
        <div class="rm-head">${r.status !== "prod" ? `<span class="rm-rank">${li + 1}</span>` : ""}<b>${esc(r.title)}</b><span class="rm-st">${st.ic} ${st.label}</span></div>
        <p>${esc(r.what)}</p>
        ${r.missing ? `<p class="rm-miss"><b>Il manque :</b> ${esc(r.missing)}</p>` : ""}
        <p class="rm-when">🗓️ ${esc(r.when)}${r.lot ? ` · <code>${esc(r.lot)}</code> ${feat(r.lot) && !ON_TEST ? "visible en prod" : ""}` : ""}</p>
        ${r.status !== "prod" ? `<div class="row rm-tools">
          <button class="btn small" data-act="rm-move" data-id="${r.id}" data-d="-1" ${li === 0 ? "disabled" : ""} aria-label="Monter">↑</button>
          <button class="btn small" data-act="rm-move" data-id="${r.id}" data-d="1" ${li === live.length - 1 ? "disabled" : ""} aria-label="Descendre">↓</button>
          <button class="btn small${c.focus === r.id ? " primary" : ""}" data-act="rm-focus" data-id="${r.id}">🎯 ${c.focus === r.id ? "On y est" : "On bosse dessus"}</button>
          <input class="rm-note" data-rmnote="${r.id}" maxlength="300" placeholder="Un mot pour Claude…" value="${esc(note)}"></div>` : ""}
      </div>`; }).join("")}</div>
    ${c.at ? `<p class="muted" style="font-size:12px;margin:8px 0 0">Dernier choix : ${esc(c.by || "")} · ${esc(new Date(c.at).toLocaleString("fr-FR", {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"}))}</p>` : ""}</div>`;
}
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-act^=rm-]"); if (!t || !isAdmin()) return;
  const id = t.dataset.id;
  if (t.dataset.act === "rm-focus") rmSave({focus:rmCfg().focus === id ? null : id});
  else if (t.dataset.act === "rm-move"){
    const ids = rmOrdered().filter(r => r.status !== "prod").map(r => r.id), i = ids.indexOf(id), j = i + +t.dataset.d;
    if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; rmSave({order:ids});
  }
});
document.addEventListener("change", ev => {
  const t = ev.target; if (!t.dataset || t.dataset.rmnote === undefined || !isAdmin()) return;
  rmSave({notes:{...(rmCfg().notes || {}), [t.dataset.rmnote]:t.value.trim().slice(0, 300)}}); toast("Noté 👍");
});
