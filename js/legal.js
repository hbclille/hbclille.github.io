/* HBCL · Mentions légales, confidentialité, cookies */
"use strict";
/* ---- mentions légales, confidentialité, cookies ---- */
function viewLegal(){
  const admin = (Store.fb && Store.fb.ADMIN_EMAIL) || "jules.letombe@gmail.com";
  return `<div class="eyebrow">Informations</div><h1>Mentions légales et confidentialité</h1>
  <div class="legal">
  <section id="lg-mentions"><h2>Mentions légales</h2>
    <p><b>Éditeur et responsable de la publication</b> : Jules Letombe, joueur et bénévole du Handball Club de Lille (HBCL), qui réalise ce site à titre bénévole et non commercial pour les équipes loisirs Lill'icoptère et Vaselille. Contact : <a href="mailto:${esc(admin)}">${esc(admin)}</a> ou le bouton « 💡 Une idée ? ».</p>
    <p><b>Hébergement du site</b> : GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis – github.com.</p>
    <p><b>Hébergement des données</b> : Google Cloud / Firebase (Google Ireland Ltd, Gordon House, Barrow Street, Dublin 4, Irlande), base de données située dans l'Union européenne.</p>
    <p>Le logo et le nom du club appartiennent au Handball Club de Lille. Les vidéos et photos restent la propriété de leurs auteurs.</p>
  </section>
  <section id="lg-privacy"><h2>Données personnelles (RGPD)</h2>
    <p><b>Qui est responsable ?</b> Jules Letombe, pour le compte des équipes loisirs du HBCL (contact ci-dessus).</p>
    <p><b>Quelles données, pourquoi ?</b></p>
    <ul>
      <li><b>Statistiques de match</b> (buts, tirs, arrêts, sanctions, temps de jeu, compositions, débriefs) : faire vivre les équipes et suivre leur progression – <i>intérêt légitime du club</i>. Visibles par tous.</li>
      <li><b>Fiche joueur</b> : nom ou surnom, équipe, poste, numéro, bras fort, et « fille / garçon » (nécessaire au règlement loisirs : un but marqué par une fille compte double). En option : photo, date de naissance (seul l'âge est affiché), taille, poids. Les champs facultatifs sont <b>visibles par tous</b> et ne sont remplis que si le joueur le souhaite – <i>consentement</i>, modifiable ou supprimable à tout moment dans « Mon compte ».</li>
      <li><b>Compte</b> : e-mail, prénom ou surnom, mot de passe (stocké chiffré par Firebase, personne n'y a accès), et la demande d'accès (équipe, poste). L'e-mail n'est jamais affiché publiquement ; seuls les administrateurs le voient – <i>exécution du service demandé</i>.</li>
      ${feat("activite") ? `<li><b>Fréquentation</b> : nombre de visites par jour (anonyme) ; pour les membres connectés, nombre de visites, jours de présence et temps passé sur le site, par mois. Sert à suivre l'usage du site et à désigner le « Supporter du mois » (seul son prénom est affiché). Détail visible uniquement par les administrateurs, conservé 2 ans – <i>intérêt légitime du club</i>.</li>` : ""}
      <li><b>Boîte à idées</b> : le message, et si tu le donnes ton prénom et ton e-mail pour qu'on te réponde. Lus uniquement par les administrateurs.</li>
      <li><b>Diffusion des matchs</b> (Twitch) et <b>replays</b> (Twitch, YouTube) : image des joueurs, des adversaires et des arbitres pendant le match – voir « Droit à l'image » ci-dessous.</li>
    </ul>
    <p><b>Qui y a accès ?</b> Tout le monde pour les stats et fiches joueurs ; les administrateurs (Jules et les admins qu'il désigne) pour les comptes, e-mails et idées ; les liveurs et capitaines pour la saisie. Prestataires techniques : Google Firebase (base de données, comptes), GitHub (hébergement), FormSubmit (envoi des e-mails de notification à l'administrateur), Twitch / YouTube (vidéos), Google Fonts (polices d'écriture). Certains sont situés aux États-Unis ; les transferts sont encadrés par le Data Privacy Framework UE–États-Unis ou les clauses contractuelles types de la Commission européenne. Aucune donnée n'est vendue ni utilisée à des fins publicitaires.</p>
    <p><b>Combien de temps ?</b> Le compte : jusqu'à sa suppression. Les fiches et stats : tant que le joueur est au club, puis conservées comme historique sportif des équipes (anonymisables sur simple demande). Les idées : 2 ans maximum. Les replays Twitch : 7 jours ; ceux publiés sur YouTube : jusqu'à leur retrait.</p>
    <p><b>Tes droits</b> : accès, rectification, effacement, opposition, limitation et portabilité de tes données, et retrait de ton consentement à tout moment. Tu modifies ta fiche toi-même dans « Mon compte », où tu peux aussi supprimer ton compte. Pour tout le reste (effacer ta fiche ou tes stats, retirer une vidéo, anonymiser ton nom), écris à <a href="mailto:${esc(admin)}">${esc(admin)}</a> : réponse sous un mois. Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL (cnil.fr).</p>
    <p><b>Mineurs</b> : la création d'un compte est réservée aux personnes de 15 ans et plus ; en dessous, avec l'accord d'un parent.</p>
  </section>
  <section id="lg-image"><h2>Droit à l'image et diffusion des matchs</h2>
    <p>Certains matchs sont filmés et diffusés en direct sur la chaîne Twitch du club, puis éventuellement publiés en replay ou en courts résumés. Les joueurs sont prévenus à l'inscription ; les adversaires et arbitres sont informés avant le coup d'envoi. <b>Toute personne peut s'opposer à la diffusion de son image</b>, avant ou après le match : il suffit de le dire au liveur (l'image est alors coupée avec l'écran d'attente) ou d'écrire à l'adresse ci-dessus pour faire retirer une vidéo. Aucun mineur n'est filmé sans l'accord de ses parents.</p>
  </section>
  <section id="lg-cookies"><h2>Cookies et stockage</h2>
    <p>Ce site n'utilise <b>aucun cookie publicitaire ni de mesure d'audience</b>. Il stocke seulement dans ton navigateur ce qui est indispensable à son fonctionnement (ta session de connexion Firebase, tes choix d'affichage), ce qui ne demande pas de consentement.</p>
    <p>Les <b>vidéos Twitch et YouTube</b> (live et replays) déposent leurs propres cookies : elles ne se chargent donc qu'après ton accord, donné en cliquant sur « Afficher les vidéos ». Tant que tu n'as pas accepté, aucun lecteur Twitch ou YouTube n'est chargé. Pour savoir si un live est en cours, le site consulte seulement l'image d'aperçu publique de la chaîne sur Twitch, sans cookie.</p>
    <p>Ton choix actuel : <b>${mediaOk() ? "vidéos acceptées" : "vidéos non chargées"}</b>. ${mediaOk() ? `<button class="btn small" data-act="media-no">Retirer mon accord</button>` : `<button class="btn small" data-act="media-ok">Accepter les vidéos</button>`}</p>
  </section>
  <section id="lg-secu"><h2>Sécurité</h2>
    <p>Les connexions sont chiffrées (HTTPS). Les comptes passent par Firebase Authentication avec validation de l'e-mail. Les droits d'écriture sont contrôlés côté serveur par des règles de sécurité : un visiteur ne peut que lire les stats, un joueur ne peut modifier que sa propre fiche, seuls les liveurs, capitaines et admins saisissent les matchs. La clé de diffusion Twitch n'est lisible que par eux.</p>
    <p class="muted" style="font-size:13px">Dernière mise à jour : 30 novembre 2026.</p>
  </section>
  </div>`;
}
