# Lots dev → prod

Version de test : https://hbclille.github.io/dev/ (base Firebase « hbcl-stats-dev »)
Version réelle : https://hbclille.github.io/ (base Firebase « hbcl-stats »)

Chaque nouveauté = un lot. Elle part d'abord en test ; Jules décide ce qui monte en prod.
Depuis le 01/12/2026, les nouveautés ont un interrupteur dans `js/features.js` : le code peut être en prod sans être visible,
et « livrer » un lot = passer sa ligne à `true` (et publier ses règles Firebase s'il en a).

## Lots en attente (tous visibles en test)

| Interrupteur | Contenu | Règles Firebase | Statut |
|---|---|---|---|
| `tags` | Débrief : « @Joueur » devient un lien surligné vers sa fiche (suggestions en tapant @, bouton « Taguer automatiquement les joueurs du match » pour un débrief collé) ; « Rédigé par » en liste déroulante des joueurs (équipe du match d'abord), nom cliquable | prod (12/12) | aucune règle |
| `statsvisu` | « Partager le résultat » ouvre un choix : le visuel actuel, une story « Les stats du match » (score, mi-temps, réussite au tir, arrêts, buts de filles / 7 m, tableau buteurs-tirs-points, gardiens, MVP), ou les deux d'un coup | prod (16/12) | aucune règle |
| `gamification` | trophées du match, palmarès, cartes (bronze/argent/or), cadres photo et shiny, rétro du mois en stories + pastilles | non | prêt |
| `prochain` | encart « prochain match » avec compte à rebours, ajout au calendrier (.ics avec rappel) | non | **en prod le 01/12/2026** |
| `partage` | visuels story 1080×1920 : résultat du match, stats de saison d'un joueur | non | **en prod le 01/12/2026** |
| `records` | records du club / de la saison, course au meilleur buteur et gardien, jalons de carrière | non | prêt |
| `pronos` | pronostics de score avant match + classement, vote « MVP du public » 48 h après | **oui** (pronos, votes) | mis de côté le 03/12 : gros lot à enrichir (points, classement mis en valeur), pas de date |
| `chat` | chat Twitch à côté du direct vidéo (page Direct), masquable, bouton « écrire dans une fenêtre Twitch » | non | **en prod le 01/12/2026** |
| `activite` | fréquentation : console admin (page Accès, par mois / par année : visites, membres, temps passé, classement), 👑 Supporter du mois (carte à collectionner, rétro du mois) | **oui** (stats, activity) : publiées en test le 01/12 | **en prod le 19/12** (règles stats + activity publiées en prod le 19/12) |
| `aide` | bulles d'aide à la 1re visite de chaque page (visite guidée, étapes sautées si l'élément n'est pas affiché), bouton « ? » pour la revoir | non | **prod le 06/12** |
| `anciens` | Les anciens : sous-menu de l'Effectif pour les joueurs partis (grisés, 🪦), fiche/compte/stats gardés, bandeau sur la fiche, ancienne équipe gardée même disparue (ex. OnLilleFans) ; « A quitté le club » / « Revient au club » ; à la sortie, recréer en prod la fiche de Juliette Bourgade (ancienne 2025-2026, photo de la fiche test pmx6nsr2ec0vkf) | test | aucune règle |
| `halloffame` | Hall of Fame : Effectif > 🏛️, élection annuelle d'un ancien (vote des membres, résultats secrets jusqu'à la clôture), plaques dorées, bandeau sur la fiche ; config/hof ; à la sortie, recréer Stan « Francky » Toutain (ancien de OnLilleFans, photo fiche test pmx7fp86qsca0p) et sa plaque 2026 | test | règle `hofVotes` publiée en test le 03/12 (à publier en prod à la sortie) |
| *(correctif)* | Partager mes stats : sans équipe → couleurs du club (plus de Lill'icoptère par défaut), initiales sans guillemets, noms longs rapetissés | **prod le 03/12** | aucune règle |
| `youtube` | bouton « 🎬 Publier sur YouTube » (admins, liveurs) sur un match terminé : le robot GitHub (robot/youtube.py) récupère le replay Twitch, monte match complet + résumé façon Mons (écran titre ~11 s, buts, feuille de stats 15 s, musique + live qui remonte quand ça s'anime), miniatures, chapitres, envoie en privé et range les liens | **oui** (ytjobs) + secrets GitHub (clé Firebase, YouTube) | en test |
| `photos` | galerie (onglet Photos) + récompenses (cartes 📸 Star des tribunes, 📷 Paparazzi, 🏆 En couverture ; cadre « flash » Star du mois) : publication par tout compte connecté, lien match / événement du club / rien, tags joueurs (refus possible), réactions, classements, « Ses photos » sur la fiche, photos dans la rétro du mois et en fond du visuel résultat | **oui** (photos, photoData, photoReacts, photoFlags, champ noTag) : publiées en test le 01/12, à publier en prod | **prod le 06/12** (règles galerie publiées en prod, 45 archives + photo Spider-Man recopiées ; fil en publications, défilement infini, miniatures à la demande, tags par saison) |

## Historique

| Lot | Statut | Date dev | Date prod | Notes |
|---|---|---|---|---|
| Socle dev/prod (bandeau test, base séparée) | prod | 2026-12-01 | 2026-12-01 | même code, la base est choisie selon l'adresse |
| Code rangé : css/ + js/ par partie, overlay séparé, README | prod | 2026-12-01 | 2026-12-01 | aucun changement visible ; à vérifier en test (toutes les pages, live, overlay) |
| Confidentialité : année de naissance seule (fiches publiques) | prod | 2026-12-01 | 2026-12-01 | nouvelles règles Firebase à publier ; les dates existantes sont réduites à l'année à la 1re visite d'un admin |
| App Check (anti-abus) | à faire | | | clé reCAPTCHA + activation dans la console, avec Jules |
| Overlay rangé en 6 fichiers + calcul des stats commun au site (js/shared.js) ; textes neutres en derby | prod | 2026-12-01 | 2026-12-01 | |
| Nettoyage : code mort retiré, commentaires en français, logo sorti du code (img/hbcl-96.png), doublons site/overlay supprimés | prod | 2026-12-01 | 2026-12-01 | |
| Gamification : trophées de chaque match (MVP, meilleur buteur, meilleure buteuse, meilleur gardien, bonnet d'âne), palmarès par saison sur la fiche joueur, cartes à collectionner (bronze / argent / or), rétro du mois en stories + pastilles des mois passés (Calendrier et Saison), cartes selon le poste, phrases par niveau, cadre photo bronze / argent / shiny selon la collection, « shiny d'âne » (5 bonnets), bonnet d'âne en 3 niveaux | dev | 2026-12-01 | | à tester par Jules ; rien n'est stocké en base, tout est calculé |
| Intégration au site du club (handballclublille.fr/hbcl-stats/) : adresse publique dans les visuels, l'agenda et les messages, lecteur Twitch autorisé dans l'iframe, adresse de la page transmise au site du club | prod | 2026-12-01 | 2026-12-01 | |
| Galerie photo (lot `photos`) : stockage « inline » dans la base (sans carte bancaire), branchable sur Cloud Storage plus tard (PhotoStore dans js/photos.js) | dev | prod | 2026-12-01 | 2026-12-06 |
| Direct : le lecteur Twitch ne se recharge plus à chaque but saisi (bloc vidéo gardé entre deux affichages) | prod | 2026-12-01 | 2026-12-01 | correctif, sans interrupteur |
| Archives photo : 45 photos du site du club (photothèque, tournoi de Genech, bandeaux) importées en test (config/archive + photoData arcNNN), onglet Archives de la galerie, fond des visuels (annonce du prochain match, résultat sans photo de match) | dev | 2026-12-01 | | à refaire sur la base prod quand la galerie sortira (import depuis le navigateur de Jules) |
| Cartes secrètes : les cartes pas encore débloquées sont des « ? » (ni nom ni objectif), pastille NOUVEAU sur sa propre fiche jusqu'à l'ouverture, niveau suivant affiché une fois la carte découverte | dev | 2026-12-01 | | dans le lot gamification |
| Cadres photo : l'aperçu admin d'un cadre (shiny, argent…) ne s'applique plus qu'à la fiche ouverte et s'efface en la quittant | dev | 2026-12-01 | | correctif |
| Logos des clubs adverses (img/clubs/, CLUB_LOGOS dans season.js) : miniature dans le classement et dans les miniatures YouTube du robot — tous les clubs de la poule (Roubaix, Mons, Décathlon, La Madeleine, Villeneuve d'Ascq, Lomme, Hem, Wattrelos) | dev | 2026-12-02 | | ajouter un logo = déposer le fichier + l'ajouter à la liste |
| Feuille de route (page Accès, admins) : statut de chaque nouveauté, ce qui manque, date proposée ; ordre, « on bosse dessus » et notes de Jules gardés dans config/roadmap | dev | 2026-12-02 | | à tenir à jour dans js/roadmap.js (ROADMAP) |


Note 06/12 : les règles en ligne sur la prod ne contiennent PAS les blocs pronos/votes (jamais publiés) ; le fichier firestore.rules de la prod les contient pour plus tard.
| Accès > Comptes en difficulté : bouton « Renvoyer un lien de validation » pour un compte à l'e-mail pas validé (envoie le lien « choisir un mot de passe », qui valide aussi l'e-mail ; Firebase ne permet pas à un admin de renvoyer l'e-mail de validation d'un autre compte) | prod | 2026-12-19 | 2026-12-19 | correctif admin, aucune règle |
