/* HBCL · « Quoi de neuf ? » : ce qui est sorti et un avant-goût de ce qui arrive (ouvert depuis la bulle 💡, visible par tous).
   Volontairement flou sur ce qui arrive : on tease, on ne dévoile pas. Quand un lot passe à true dans features.js (prod),
   il quitte « Bientôt » et rejoint « Déjà là » tout seul, avec sa vraie description.
   Tenu à jour par Claude, en même temps que la feuille de route des admins (js/roadmap.js). */
"use strict";

/* ce qui est sorti (le plus récent en haut) */
const NEWS_DONE = [
  {d:"3 déc.", ic:"📲", t:"« Partager mes stats » : le visuel prend les couleurs du club pour les joueurs sans équipe, et les noms longs tiennent sur la ligne."},
  {d:"2 déc.", ic:"⚽", t:"Les buts des filles comptent double au classement des buteurs : 3 buts, 6 points."},
  {d:"2 déc.", ic:"🛡️", t:"Les logos des clubs dans le classement."},
  {d:"1er déc.", ic:"💬", t:"Le chat Twitch à côté du direct vidéo."},
  {d:"1er déc.", ic:"⏳", t:"Le prochain match en page d'accueil : compte à rebours et ajout à l'agenda du téléphone."},
  {d:"1er déc.", ic:"📲", t:"Des visuels prêts à partager en story après chaque match."},
];
/* ce qui arrive : une phrase mystère tant que ce n'est pas sorti, la vraie description après */
const NEWS_SOON = [
  {lot:"activite", ic:"👑", when:"Décembre", tease:"Une couronne pour les plus fidèles du site…", reveal:"Supporter du mois : le membre le plus présent sur le site gagne sa carte 👑."},
  {lot:"photos", ic:"📸", when:"Décembre", tease:"Gardez vos téléphones chargés pour la soirée de Noël…", reveal:"La galerie photo du club : publie, tague tes coéquipiers, réagis."},
  {lot:"aide", ic:"🧭", when:"Décembre", tease:"Un petit guide pour ne rien rater.", reveal:"Des bulles d'aide sur chaque page, et le bouton « ? » pour les revoir."},
  {lot:"gamification", ic:"🃏", when:"Décembre", tease:"Des choses à collectionner. Certaines sont secrètes…", reveal:"Trophées de chaque match, cartes à collectionner, joueurs shiny."},
  {lot:"pronos", ic:"🔮", when:"Janvier", tease:"Et si tu devinais le score avant tout le monde ?", reveal:"Les pronos avant le match et le MVP du public."},
  {lot:"records", ic:"📈", when:"Janvier", tease:"Des records à battre et des caps à franchir.", reveal:"Records du club, jalons de carrière et titres sur les fiches."},
];
const newsOut = s => !!LOTS[s.lot];   // ce que voit le vrai site (même sur la version test, pour voir le rendu public)

function newsView(){
  const out = NEWS_SOON.filter(newsOut), soon = NEWS_SOON.filter(s => !newsOut(s));
  const li = (ic, t, d, cls = "") => `<li class="${cls}"><span class="nw-ic">${ic}</span><span class="nw-t">${t}</span>${d ? `<small>${d}</small>` : ""}</li>`;
  return `<div class="newsbox">
    ${soon.length ? `<h4>🚀 Bientôt</h4><ul class="nwlist soon">${soon.map(s => li(s.ic, esc(s.tease), s.when, "tease")).join("")}</ul>
      <p class="muted" style="font-size:12px;margin:-4px 0 0">On n'en dit pas plus… Le jour J, ce sera ici.</p>` : ""}
    <h4>✅ Déjà là</h4><ul class="nwlist">${out.map(s => li(s.ic, esc(s.reveal), "")).join("")}${NEWS_DONE.map(x => li(x.ic, esc(x.t), x.d)).join("")}
      ${li("🏁", "Et avant ça : les stats en direct, l'overlay du stream, les fiches joueurs, les classements…", "")}</ul>
  </div>`;
}
