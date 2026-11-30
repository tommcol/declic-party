# Déclic Party · campagne de fiabilisation

La branche `show-experience` porte cette campagne. Au départ elle contenait déjà les 69 commits qui la séparaient de `main`. Les corrections restent dans des commits distincts et réversibles. Le serveur reste local, avec WebSocket et SQLite. Les dépendances de Playwright et fast-check servent aux essais, hors de l’installation de jeu.

| Chantier | Travail vérifié | Reste à vérifier ou à compléter |
| --- | --- | --- |
| Roulettes | Arrêt synchronisé, effet réel de STOP, résultat exact à l’écran et double vote catégorie puis playlist. Les catégories sans voix conservent le choix automatique. | Cadence sonore et décalage perçu sur le Wi-Fi de la soirée. |
| Jeu, scores et synchronisation | Confirmation du QCM Blind test réduite, horodatage serveur à la réception, refus du doublon, restauration et persistance. Mécaniques et barèmes existants conservés. | Latence à 300 en conditions réelles et couverture des appareils physiques. |
| Répétition | Trois manches du Blind test, votes, STOP, figurants avec avatars et reconnexion. Les huit tailles sont proposées et Chromium a testé 10 et 300 figurants sous Node.js 22. | Scénarios de répétition spécifiques aux autres jeux et simulation d’une campagne Wi-Fi. |
| Bibliothèque et audio | Décodage, volume, signalement du début calme et remplacement en préparation. Les playlists trop courtes restent consultables et indiquent le seuil du tirage. Les 5 380 références sources ont des couples normalisés artiste et titre distincts à cette révision. | Revue des titres proches, exhaustivité année/genre, extraits réels et qualité d’écoute. |
| Régie et assistant | Records, égalités, séries, scores ex æquo et résultats musicaux ajoutés aux annonces existantes. | Appréciation de la pertinence au micro sur une soirée complète. |
| Statistiques et TV | Répartition animée, mode réduit, diffusion après révélation. | Graphiques avancés d’évolution et profils individuels approfondis. |
| Jeux | La roue et les décors couvrent les jeux actifs. Les scénarios Node existants ont été rejoués. La version autonome d’Une seconde pour trouver reste retirée du choix des jeux. | Refonte spécifique et test visuel complet jeu par jeu. |
| Direction artistique | Huit révélations de décor distinctes, signatures sonores supplémentaires et habillage alpin existant du Tyrolien. | Contrôle sonore et visuel sur le matériel de la soirée. |
| Affichage et ergonomie | Canvas TV 1920 × 1080, 16:9 vérifié sur trois formats. Téléphone et tablette simulés pendant une manche. | Appareils réels, notamment Safari iPhone et TV. |
| Cycle de soirée | Téléphone, partie, clôture, fichier JSON vérifié et nouvelle soirée sans anciennes playlists. L’archivage après redémarrage est couvert côté serveur. | Répétition générale avec extraits commerciaux et vraie installation. |
| Qualité | 137 tests intégrés, 12 000 trajectoires et 2 000 scénarios de propriétés. Tests navigateur sur la roulette, le vote, le parcours, la répétition et l’audio. | Campagne longue sur Batocera et tests au-delà du Blind test pour les pointes de charge. |

## Reproduction

- `npm test` pour les tests de production et d’intégration.
- `node tests/roulette-properties.mjs` avec [fast-check](https://fast-check.dev/docs/core-blocks/), installé à part. `DECLIC_FAST_CHECK_PATH` accepte le chemin du module. Par défaut, les scénarios sont générés avec la graine `20261130`. Modifier `DECLIC_QA_SEED` permet une autre campagne.
- `node tests/browser-roulette.mjs`, `node tests/browser-rehearsal.mjs` et `node tests/browser-audio.mjs` avec [Playwright](https://playwright.dev/) et Chromium. `DECLIC_PLAYWRIGHT_PATH` et `DECLIC_CHROMIUM_PATH` peuvent pointer sur des installations existantes.
- `node scripts/check-local-load.mjs` mesure les huit paliers en local.

Le choix musical a été repris après le test sur plusieurs écrans. Quand des votes ont désigné une catégorie, les joueurs disposent d’un nouveau bulletin pour les playlists compatibles de cette catégorie. Si les joueurs ne votent pas, le tirage automatique sélectionne la suite. Les tests vérifient que ce second bulletin repart sans ancienne voix.

Pour revenir au comportement précédent d’un chantier, annuler son commit avec `git revert` au salon. Ces lots ne changent pas le format des archives ni celui du catalogue.

## Charge mesurée le 30 novembre 2026

Campagne de huit paliers, Node.js 22.23.5 sur Linux x64, boucle locale. La mesure couvre le serveur et les clients simulés réunis. Les mesures suivent la publication du lot Plateaux et précèdent la correction finale du vote de playlists, qui ne touche pas la boucle de réponse du Blind test.

| Joueurs | Manches | Confirmations | Délai de confirmation p95 | Mise à jour TV maximale |
| ---: | ---: | ---: | ---: | ---: |
| 3 | 3 | 9 | 4,2 ms | 79,8 ms |
| 10 | 3 | 30 | 9,1 ms | 80,9 ms |
| 20 | 3 | 60 | 14,4 ms | 101,1 ms |
| 30 | 3 | 90 | 40,1 ms | 92,4 ms |
| 50 | 3 | 150 | 62,2 ms | 83,9 ms |
| 100 | 3 | 300 | 246,2 ms | 247,5 ms |
| 200 | 3 | 600 | 498,6 ms | 500,4 ms |
| 300 | 15 | 4 500 | 3 875,7 ms | 3 885,5 ms |

Aucune erreur ni déconnexion inattendue. Au dernier palier, cinq reconnexions provoquées réussies, 548,5 Mio de mémoire résidente au pic et 592 Mio échangés. Le délai à 300 reste trop élevé pour une soirée dans de bonnes conditions. La validation matérielle sur Batocera reste ouverte.

### Nouvelle mesure après optimisation du stockage local

Le serveur Node conserve en mémoire l’historique déjà lu entre les réponses d’une même manche. Les réponses en cours restent lues et écrites dans SQLite. La référence à l’historique est réutilisée uniquement si l’identifiant de partie et la révision du point de sauvegarde correspondent. Une écriture complète ou une suppression libère la référence. Le format de la base est identique et le programme peut relire les soirées qui existaient avant la mise à jour.

Sur le même scénario de 15 manches à 300 joueurs, les 4 500 réponses ont de nouveau été confirmées. Le p95 de confirmation passe de 3 875,7 ms à 815 ms et le délai maximal TV de 3 885,5 ms à 830 ms. Le pic de mémoire du processus commun serveur et clients passe de 548,5 Mio à 342,4 Mio. La durée de l’essai passe de 104,2 s à 80,7 s. Cinq reconnexions provoquées, aucune erreur et aucune déconnexion inattendue. Le Wi-Fi et le matériel Batocera restent à mesurer.

Les 137 tests Node.js 22.23.5 passent, dont l’abandon d’une transaction, deux réponses successives, la relecture de SQLite après redémarrage et le remplacement de l’historique à la révélation. Le parcours Chromium a été rejoué sur ce lot. Un `git revert` peut être effectué au salon, sans migration de données.
