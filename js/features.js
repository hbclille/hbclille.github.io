/* HBCL · Interrupteurs des lots : chaque nouveauté se livre en prod indépendamment des autres.
   Version test (/dev/) : tout est activé. Vrai site : seulement les lots passés à true ci-dessous.
   Livrer un lot = passer sa ligne à true sur la prod (et publier ses règles Firebase s'il en a). */
"use strict";
const LOTS = {
  gamification: false,  // trophées du match, palmarès, cartes à collectionner, cadres photo, rétro du mois en stories
  prochain:     true,   // encart « prochain match » avec compte à rebours, ajout au calendrier du téléphone
  partage:      true,   // visuels à partager (story Instagram du résultat, carte joueur)
  records:      false,  // records du club, jalons de carrière, course au meilleur buteur, titres sur la fiche
  pronos:       false,  // pronostics avant match et vote « MVP du public » (mis de côté : gros lot à enrichir)
  chat:         true,   // chat Twitch à côté du direct vidéo, sur la page Direct
  photos:       true,   // galerie photo du club : publication, tags, réactions, classements, archives (règles Firebase)
  activite:     false,  // fréquentation (console admin), « Supporter du mois » et sa carte (règles Firebase à publier)
  aide:         true,   // bulles d'aide à la première visite de chaque page, bouton « ? » pour les revoir
  anciens:      false,  // « Les anciens » : joueurs partis du club, à part dans l'effectif (version 🪦), fiche toujours accessible
  halloffame:   false,  // Hall of Fame : un ancien élu chaque saison par les membres (Effectif > 🏛️) ; règles hofVotes
  tags:         true,
  statsvisu:    true,   // « Partager le résultat » : choix entre le visuel, les stats résumées ou les deux   // débrief : @Joueur cliquable vers sa fiche, suggestions, tag auto ; « Rédigé par » en liste déroulante
  youtube:      false,  // bouton « Publier sur YouTube » (robot GitHub : replay Twitch → match complet + résumé) ; règles ytjobs
};
const ON_TEST = /^\/dev(\/|$)/.test(location.pathname) || location.hostname === "localhost";   // localhost : tests automatiques
const feat = k => ON_TEST || !!LOTS[k];

/* Adresse publique : l'appli est intégrée dans la page du site du club (WordPress) ; c'est elle qu'on donne aux gens.
   La version test garde son adresse. */
const PUBLIC_URL = ON_TEST ? location.origin + location.pathname.replace(/index\.html$/, "") : "https://handballclublille.fr/hbcl-stats/";
const PUBLIC_HOST = PUBLIC_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");
const EMBED_ORIGINS = ["https://handballclublille.fr", "https://www.handballclublille.fr"];
const IN_FRAME = (() => { try { return window.top !== window.self; } catch(e){ return true; } })();
/* Twitch exige la liste de tous les sites qui affichent son lecteur (la page du club l'intègre dans une iframe) */
const twitchParents = () => [...new Set([location.hostname, ...EMBED_ORIGINS.map(o => o.replace("https://", ""))])].map(h => "parent=" + h).join("&");
/* dans l'iframe du site du club : on donne la page en cours à la page parente, pour que son adresse soit partageable */
function tellParent(){ if (!IN_FRAME) return; for (const o of EMBED_ORIGINS) try { window.parent.postMessage({hbclHash:location.hash}, o); } catch(e){} }

