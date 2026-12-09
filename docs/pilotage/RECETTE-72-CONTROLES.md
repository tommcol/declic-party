# Contrôle de clôture fonctionnelle — 9 décembre 2026

Référence de départ : 364cd9fb785230bbb3571813d7e65bc844c1a4be. CI push [48251546222](https://github.com/tommcol/declic-party/actions/runs/48251546222), jobs check et tv-browser réussis, journal : 228 tests, 228 réussis, 0 échec, 0 ignoré. Compilation locale réussie sur CI ; le clone local dans Chat n'a pas pu être réalisé (DNS indisponible). Aucun test physique ni charge 300.

## Correction de périmètre
Le menu client proposait huit jeux, mais le serveur acceptait encore progressive et la roulette ne refusait que soundtrack. Les deux identifiants sont désormais exclus des nouvelles parties et des tirages ; aucune migration destructive des archives. Le mode d'écoute progressive du Blind test est conservé. Assertions HTTP et WebSocket ajoutées à tests/local-server.test.mjs. CI [48256513303](https://github.com/tommcol/declic-party/actions/runs/48256513303) réussie.

## Matrice des 72 contrôles de recette
NT = contrôle complet non attesté ; P = preuve partielle réussie sur données synthétiques ou test moteur, pas une recette complète ; OK = parcours complet attesté. Enregistrer le commit, le scénario, la preuve et le résultat. La présence d'un P ne garantit pas la validation en soirée. 
| Jeu | Démarrage | Règles | Audio | Réponses | Révélation | Auto | Passer | Fin | Rejouer |
|---|---|---|---|---|---|---|---|---|---|
| Blind test | P | P | NT | P | P | P | P | P | NT |
| Bingo musical | P | P | NT | P | P | P | P | P | NT |
| Frise musicale | P | P | NT | P | P | P | P | P | NT |
| La bonne pochette | P | P | NT | P | P | P | P | P | NT |
| Les reprises | P | P | NT | P | P | P | P | P | NT |
| Maillon faible | P | P | NT | P | P | P | P | P | NT |
| Dernier survivant | P | P | NT | P | P | P | P | P | NT |
| Le Tyrolien | P | P | NT | P | P | P | P | P | NT |

### Critères communs
Démarrage : configuration compatible, participants et playlist ; règles : texte cohérent avec moteur ; audio : MP3 local et repli Deezer, sortie TV ; réponses : confirmation, refus doublons et tardives, reconnexion ; révélation : bonne solution, scores cohérents ; auto : enchaînement jusqu'à fin ; passer : aucun point ni pénalité, rejet réponse obsolète ; fin : classement et bilan archivés ; rejouer : nouvelle sélection sans perte scores soirée.

### Preuves partielles existantes
- tests/rehearsal-games.test.mjs : huit jeux, réponses et révélation, vote alpine, reprise après arrêt Blind test ; scénarios actualisés pour Bingo QCM (40 titres, cartons 16, trois verdicts) et Maillon faible (six manches, vote, élimination et points hors compétition). CI de cette actualisation réussie ; le cycle de 40 tirages est couvert séparément par le test moteur.
- tests/bingo-40.test.mjs, tests/bingo-qcm.test.mjs, tests/second-session-rules.test.mjs : règles modernes testées unitairement, à compléter avec scénarios humains.
- tests/common-skip.test.mjs : passage Bingo, Maillon faible et Dernier survivant ; tests/competition-continuity.test.mjs et tests/evening-scores.test.mjs : continuité.
- tests/browser-tv-verdicts.mjs : rendu TV de scénarios synthétiques ; le cinéma archivé reste couvert pour compatibilité historique et ne compte pas dans les 72.
- tests/browser-player-reconnect.mjs, browser-post-elimination.mjs, browser-roulette.mjs, browser-rehearsal.mjs : présents dans le dépôt, pas explicitement appelés par le workflow check.yml à la référence de départ.
- Work : exécuter les parcours multi-appareils, vérification DOM et audio TV réel, charge 300, refonte graphique, animation 3D et analyse acoustique complexe. Ne pas rouvrir pochettes, décors, Cloudflare ou installation Batocera.

## État
Audit partiel, mission Chat non terminée. Aucun résultat de recette complète ne doit être déduit du nombre de tests unitaires. Le dossier [ressources artistiques et sonores](RESSOURCES-ARTISTIQUES-WORK.md) est publié : 100 candidats CC0 identifiés, écoute et intégration non réalisées. Corrections de répétition : 3a227e4, CI [48257309039](https://github.com/tommcol/declic-party/actions/runs/48257309039) réussie. Enrichissement des reprises : 69f78dd, CI réussie. Les autres corrections fonctionnelles et les parcours complets restent à examiner.

## Reprise suivante — 9 décembre
CI [48258029821](https://github.com/tommcol/declic-party/actions/runs/48258029821) (reprises) et [48258291629](https://github.com/tommcol/declic-party/actions/runs/48258291629) (Bingo QCM et Maillon faible moderne) réussies. Le dernier journal check confirme 229 tests réussis, aucun échec ni ignoré. Correction 46d3346 : confirmation de refus de réponse liée à l'identifiant de manche, état serveur renvoyé en cas de doublon, protection de la saisie écrite contre les doubles envois. Le scénario Chromium smartphone/reconnexion a été actualisé pour les huit jeux actifs, et intégré au workflow existant ; test écrit ajouté. Résultats de ces nouveaux commits non confirmés au moment de la publication. Les 72 parcours complets restent à attester.

## Preuves supplémentaires — reprise du 9 décembre
- [Job Chromium 148162434209](https://github.com/tommcol/declic-party/actions/runs/48263339337/job/148162434209) sur 6d44aa4 : les huit scénarios smartphone ont réussi (lancement avec questions synthétiques, réponse correcte, rechargement pendant la manche, confirmation conservée, révélation, rechargement après verdict, absence de débordement horizontal et arrêt manuel). Un scénario supplémentaire valide le Blind test écrit : double envoi bloqué, réponse partielle puis complétée. Cela justifie les P Démarrage, Réponses, Révélation et Fin ; pas une certification du choix des playlists, de l'audio ou des fins naturelles. Les P Règles reposent sur les trois étapes pédagogiques de chaque jeu testées dans la CI antérieure. Les trois P Passer reposent sur common-skip.test.mjs. Total : 43 preuves partielles et 29 contrôles sans preuve spécifique, aucun parcours complet certifié.
- CI globale 48263170627 et 48263339337 : échec du job check par double déclaration de la variable rejected dans le test local-server.test.mjs ; job Chromium réussi. Correction de la déclaration dans 5947f3a. CI de référence corrigée : [48263774416](https://github.com/tommcol/declic-party/actions/runs/48263774416), résultat définitif non confirmé au moment de la rédaction.
- 4feee15 : règles pédagogiques complétées et centralisées, mention de source MP3 locale distincte de Deezer. Nouveaux tests ajoutés. Pas de modification des règles moteur par ce commit.
- bb3eb149 : livraison concurrente de verdicts TV, conservée intacte ; elle descend de 5947f3a. Voir [document TV](TV-VERDICTS-GRAND-SOIR.md). Son état CI doit être contrôlé indépendamment.
- Aucun accès à l'installation Batocera, aucune action Cloudflare. Tests audio physique, charge, enchaînement automatique complet, passage de tous les jeux, nouvelle playlist et bilan final restent à terminer. Ne pas annoncer la fin de mission.

## Reprise fonctionnelle suivante — 9 décembre
- Les CI 48263774416, 48263900211, 48264057979 et 48264622099 sont réussies : correction serveur, verdicts TV, matrice et cérémonies.
- c5728ba : passer un premier extrait indisponible en restant au salon, sans empêcher l'initialisation des cartons/vies/frise ; passer une manche du Tyrolien ne fait pas progresser le numéro de manche. [Job check 148173030595](https://github.com/tommcol/declic-party/actions/runs/48266463049/job/148173030595) : 234 tests réussis, 0 échec. La CI complète a réussi. Le contrôle Passer obtient une preuve partielle dans les huit jeux, pas encore sur matériel réel.
- 2ac0897 : identifiant de tirage Bingo propre à chaque partie ; tests sur horloge simulée des huit cycles, 40 tirages Bingo, vote Maillon faible, fin naturelle, points et retour au salon. [Job check 148173652822](https://github.com/tommcol/declic-party/actions/runs/48266646313/job/148173652822) : les huit scénarios automatiques ont réussi, total 242/243 ; seule une assertion héritée attendant bingo-round-0 échoue, corrigée dans e191dbc. Le contrôle Auto obtient une preuve partielle pour les huit jeux : le chargement effectif des extraits et l'enchaînement dans le navigateur restent à vérifier.
- db3c050 : relance automatique après réception de l'état serveur à la reconnexion, protection contre un démarrage obsolète et les tentatives doublées ; tests de garde ajoutés. CI à contrôler, pas de test réel de perte réseau de la régie attesté à ce stade.
- ce917fe : lot de conduite de régie publié simultanément sur la même branche ; conservé, voir [document régie](REGIE-CONDUITE-GRAND-SOIR.md).
- Matrice : 56 contrôles avec preuve partielle, 16 sans preuve spécifique (audio et nouvelle playlist/rejeu), toujours zéro parcours complet certifié. Aucun déploiement Batocera ou Cloudflare.
