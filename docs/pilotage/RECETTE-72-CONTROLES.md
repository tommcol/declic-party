# Contrôle de clôture fonctionnelle — 9 décembre 2026

Référence de départ : 364cd9fb785230bbb3571813d7e65bc844c1a4be. CI push [48251546222](https://github.com/tommcol/declic-party/actions/runs/48251546222), jobs check et tv-browser réussis, journal : 228 tests, 228 réussis, 0 échec, 0 ignoré. Compilation locale réussie sur CI ; le clone local dans Chat n'a pas pu être réalisé (DNS indisponible). Aucun test physique ni charge 300.

## Correction de périmètre
Le menu client proposait huit jeux, mais le serveur acceptait encore progressive et la roulette ne refusait que soundtrack. Les deux identifiants sont désormais exclus des nouvelles parties et des tirages ; aucune migration destructive des archives. Le mode d'écoute progressive du Blind test est conservé. Assertions HTTP et WebSocket ajoutées à tests/local-server.test.mjs. CI [48256513303](https://github.com/tommcol/declic-party/actions/runs/48256513303) réussie.

## Matrice des 72 contrôles de recette
Chaque cellule NT = parcours complet non attesté à ce stade. Les tests partiels listés plus bas sont des preuves complémentaires, pas des validations intégrales. Pour chaque contrôle, enregistrer le commit, le scénario, la preuve et le résultat (OK/échec/NT). 
| Jeu | Démarrage | Règles | Audio | Réponses | Révélation | Auto | Passer | Fin | Rejouer |
|---|---|---|---|---|---|---|---|---|---|
| Blind test | NT | NT | NT | NT | NT | NT | NT | NT | NT |
| Bingo musical | NT | NT | NT | NT | NT | NT | NT | NT | NT |
| Frise musicale | NT | NT | NT | NT | NT | NT | NT | NT | NT |
| La bonne pochette | NT | NT | NT | NT | NT | NT | NT | NT | NT |
| Les reprises | NT | NT | NT | NT | NT | NT | NT | NT | NT |
| Maillon faible | NT | NT | NT | NT | NT | NT | NT | NT | NT |
| Dernier survivant | NT | NT | NT | NT | NT | NT | NT | NT | NT |
| Le Tyrolien | NT | NT | NT | NT | NT | NT | NT | NT | NT |

### Critères communs
Démarrage : configuration compatible, participants et playlist ; règles : texte cohérent avec moteur ; audio : MP3 local et repli Deezer, sortie TV ; réponses : confirmation, refus doublons et tardives, reconnexion ; révélation : bonne solution, scores cohérents ; auto : enchaînement jusqu'à fin ; passer : aucun point ni pénalité, rejet réponse obsolète ; fin : classement et bilan archivés ; rejouer : nouvelle sélection sans perte scores soirée.

### Preuves partielles existantes
- tests/rehearsal-games.test.mjs : huit jeux, réponses et révélation, vote alpine, reprise après arrêt Blind test ; scénarios actualisés pour Bingo QCM (40 titres, cartons 16, trois verdicts) et Maillon faible (six manches, vote, élimination et points hors compétition). CI de cette actualisation à contrôler ; le cycle de 40 tirages est couvert séparément par le test moteur.
- tests/bingo-40.test.mjs, tests/bingo-qcm.test.mjs, tests/second-session-rules.test.mjs : règles modernes testées unitairement, à compléter avec scénarios humains.
- tests/common-skip.test.mjs : passage Bingo, Maillon faible et Dernier survivant ; tests/competition-continuity.test.mjs et tests/evening-scores.test.mjs : continuité.
- tests/browser-tv-verdicts.mjs : rendu TV de scénarios synthétiques ; le cinéma archivé reste couvert pour compatibilité historique et ne compte pas dans les 72.
- tests/browser-player-reconnect.mjs, browser-post-elimination.mjs, browser-roulette.mjs, browser-rehearsal.mjs : présents dans le dépôt, pas explicitement appelés par le workflow check.yml à la référence de départ.
- Work : exécuter les parcours multi-appareils, vérification DOM et audio TV réel, charge 300, refonte graphique, animation 3D et analyse acoustique complexe. Ne pas rouvrir pochettes, décors, Cloudflare ou installation Batocera.

## État
Audit partiel, mission Chat non terminée. Aucun résultat de recette complète ne doit être déduit du nombre de tests unitaires. Le dossier [ressources artistiques et sonores](RESSOURCES-ARTISTIQUES-WORK.md) est publié : 100 candidats CC0 identifiés, écoute et intégration non réalisées. Corrections de répétition : 3a227e4, CI [48257309039](https://github.com/tommcol/declic-party/actions/runs/48257309039) réussie. Enrichissement des reprises : 69f78dd, CI à contrôler. Les autres corrections fonctionnelles et les parcours complets restent à examiner.

## Reprise suivante — 9 décembre
CI [48258029821](https://github.com/tommcol/declic-party/actions/runs/48258029821) (reprises) et [48258291629](https://github.com/tommcol/declic-party/actions/runs/48258291629) (Bingo QCM et Maillon faible moderne) réussies. Le dernier journal check confirme 229 tests réussis, aucun échec ni ignoré. Correction 46d3346 : confirmation de refus de réponse liée à l'identifiant de manche, état serveur renvoyé en cas de doublon, protection de la saisie écrite contre les doubles envois. Le scénario Chromium smartphone/reconnexion a été actualisé pour les huit jeux actifs, et intégré au workflow existant ; test écrit ajouté. Résultats de ces nouveaux commits non confirmés au moment de la publication. Les 72 parcours complets restent à attester.
