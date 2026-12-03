# HBCL Stats

Site des matchs du Handball Club de Lille (Vaselille, Lill'icoptère) : calendrier, convocations, saisie en direct au bord du terrain, stats, overlay pour le stream.

- Consultation ouverte à tous, sans compte.
- Saisie réservée aux comptes autorisés ; l'administrateur gère les accès dans l'onglet « Accès ».
- Hébergement : GitHub Pages, sans étape de build (HTML, CSS et JavaScript servis tels quels).
- Données et comptes : Firebase (Firestore + Authentication e-mail / mot de passe).

## Deux environnements

| | Adresse | Dépôt | Base Firebase |
|---|---|---|---|
| Prod | https://hbclille.github.io/ | `hbclille/hbclille.github.io` | `hbcl-stats` |
| Test | https://hbclille.github.io/dev/ | `hbclille/dev` | `hbcl-stats-dev` |

Le code est le même : `firebase-config.js` choisit la base selon l'adresse (`/dev/` → base de test).
La version test affiche un bandeau violet. Les nouveautés partent d'abord en test ; le registre `LOTS.md` dit ce qui est monté en prod.

## Sécurité

La configuration Firebase (`firebase-config.js`) **n'est pas un secret** : elle est envoyée à chaque navigateur qui ouvre le site.
La protection vient des règles `firestore.rules` (publiées dans la console Firebase) :
lecture publique des joueurs, matchs et actions ; écriture réservée aux comptes à l'e-mail validé que l'admin a autorisés ;
données privées (clés de stream, comptes, demandes, idées) lisibles par les seuls admins ou saisisseurs.
Les fiches joueurs étant publiques, seule l'année de naissance y est gardée.

## Organisation du code

```
index.html            squelette de la page + liste des scripts (dans l'ordre)
overlay.html          overlay du stream (scène 1920×1080)
firebase-config.js    choix de la base (prod / test)
firestore.rules       règles de sécurité (à publier dans la console)
css/site.css          styles du site
css/gamification.css  styles des trophées, cartes et stories
css/overlay.css       styles de l'overlay
js/shared.js          commun au site et à l'overlay : calcul des stats, chrono, temps morts
js/env.js             bandeau « version test »
js/core.js            équipes, stockage (Firebase ou démo locale), comptes, saisons, temps morts, résumé, logos
js/router.js          routes (#accueil, #live-…), navigation, derby (fiches jumelles)
js/render.js          rendu général, cartes de match, calendrier
js/legal.js           mentions légales, confidentialité, cookies
js/club-events.js     événements du club, heures de rendez-vous
js/match-form.js      formulaire de match et convocation
js/roster.js          effectif
js/live.js            saisie en direct (mode derby compris)
js/ideas.js           boîte à idées
js/match-stats.js     stats d'un match
js/player.js          fiche joueur
js/account.js         connexion et compte
js/access.js          gestion des accès (admin), copie des données en test, photos
js/direct.js          page Direct publique, Twitch, consentement vidéos
js/compo.js           compo sur le terrain
js/kit.js             kit live et régie de l'overlay
js/season.js          classement, vidéos, débrief, page Saison
js/awards.js          gamification : trophées du match (MVP, buteur·se, gardien, bonnet d'âne), palmarès, cartes
js/recap.js           rétro du mois en stories (ouverte à la 1re visite du mois)
js/charts.js          graphiques SVG, horloge
js/actions.js         toutes les actions de l'utilisateur (clics, formulaires)
js/boot.js            démarrage
js/firebase.js        connexion à Firebase (module)
js/overlay/stage.js   overlay : scène 1920×1080 et options de l'adresse
js/overlay/state.js   overlay : état (matchs, joueurs, actions) et stats affichées
js/overlay/scenes.js  overlay : écrans (attente, avant-match, mi-temps, temps mort, stats, fin)
js/overlay/draw.js    overlay : match affiché, chrono, exclusions
js/overlay/fx.js      overlay : animations (buts, arrêts, séries, sanctions)
js/overlay/main.js    overlay : connexion à Firebase (module)
data/classement.json  classement du championnat (mis à jour tous les 2 jours)
scripts/update_classement.py  lit protournoi.fr, contrôle et réécrit data/classement.json
.github/workflows/classement.yml  lance ce script tous les 2 jours (ou à la main : onglet Actions)
bump.sh               nouvelle version : les pages ouvertes se rechargent et les css/js sont redemandés
```

Les scripts du site sont des scripts classiques chargés dans l'ordre et partagent la même portée globale :
pas de bundler, pour que le site reste hébergeable tel quel sur GitHub Pages.
