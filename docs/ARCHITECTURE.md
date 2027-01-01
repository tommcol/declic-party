# Déclic Party — architecture et maintenance

Point d'entrée pour les nouveaux développeurs et assistants : [AGENTS.md](../AGENTS.md). Branche exclusive : `show-experience`. Ne pas confondre code historique, les fonctionnalités servies par le build et les laboratoires.

## Carte des responsabilités

| Domaine | Fichiers et responsabilités |
|---|---|
| Démarrage | `dev.mjs` construit et lance les deux serveurs Node, soirée et répétition ; `scripts/launcher.mjs` supervise les mises à jour et sauvegardes. |
| Assemblage | `build.mjs` répertorie les ressources publiques et concatène les modules Worker ; `buildLocal()` génère `dist/local-worker.mjs` avec l'adaptateur Node. Vérifier ce manifeste lors de tout ajout de module. |
| HTTP / temps réel | `local/server.mjs` adapte HTTP/WS à la même interface Worker et sérialise les opérations par salon. `local/http.mjs` valide les URL et plages binaires ; `local/static.mjs` sert les versions et caches. `src/worker.js` route les API et implémente `PartyRoom`. |
| Règles des jeux | `public/engine.js` contient le moteur partagé, les transitions, chronomètres, scores, classement et distinctions ; `public/teams.js`, `public/roulette.js`, `src/tyrolien*.js` et `public/karaoke.js` portent les règles spécialisées. |
| Régie et joueurs | `public/app.js` orchestre les vues et événements. `host-views.js`, `host-commands.js`, `host-navigation.js`, `selection-plan.js`, `player-*.js`, `tv-views.js` assurent les responsabilités spécialisées. `screen.js` est le point d'entrée de l'interface. |
| Réseau navigateur | `public/realtime.js` : reconnexion, horloge serveur, état différentiel. Ne pas contourner les contrôles de rôle, d'identité de manche ou de séquence. |
| Grand Soir | `public/show*.js`, `av-runtime.js`, `grand-soir-waiting.js`, `tyrolien-tv-*.js` et CSS : spectacle, animation, scènes, révélations, synchronisation. Les styles joueur/cartoucheur sont dérivés de `style.css` et `show.css` par `local/player-css.mjs` : toute extraction CSS doit préserver ce filtrage et les tests. |
| Audio | `public/audio.js`, `show-audio.js`, `show-sound.js`, `media-store.js` : Web Audio, effets, médias et sorties. `local/music-assistant.mjs` et `music-analysis*.mjs` : MP3 locaux et analyse. |
| Music Studio | `public/music-studio.js`, `music-library.js`, `music-*.js` : interface ; `src/library.js`, `library-master.js`, `library-corrections.js`, `catalog.js`, `music-credits.js`, `music-verification-runner.js`, services `local/music-*.mjs` et `local/work-posters.mjs` : données, enrichissement, analyse et automatisation. Enrichissement Deezer : sélection automatique de la première sortie (`preferEarliest`) uniquement sans verrou d'édition, lorsque tous les albums candidats examinés (limite de 5 sans erreur ni quota code 4) ne se réduisent pas à des rééditions/remasters/compilations (les lives restent conservés si demandés) ; sinon maintien en révision manuelle avec les choix. Normalisation des duos (`et` / `&` / `and`), retrait des mentions éditoriales d'artiste et des suffixes BO (sans confondre VF et VO), retries sur quota `providerCode === 4`, lots de pochettes par 2 avec cache d'album partagé, et extrait audio de secours toujours classé « à vérifier » sans verrou d'édition. Affiches d'œuvres : recherche élargie au titre de base avant séparateur, propositions candidates conservées en « à vérifier » en cas d'homonymie ou de correspondance proche (sans écrasement automatique), et reprise automatique des échecs précédents dès qu'une clé TMDB est ajoutée. Suivi de vérification : `job.results` (200 derniers titres) expose pour chaque chanson les champs importés, à vérifier, manquants et leur raison avec filtres dans les panneaux **Traitements** et automatisation. Sélecteur de catalogue non destructif (`library_settings.catalogMode` via `/api/library/settings`, protégé pendant une soirée) : mode `full` (défaut, catalogue intégré + imports) ou `custom` (imports Deezer, découvertes et MP3 locaux uniquement) sans jamais supprimer ni altérer `LIBRARY_MASTER`, les MP3 ou les corrections. |
| Cartoucheur | `public/cartoucheur-views.js`, `spectacle.js`, branche cartoucheur dans `src/worker.js` : appairage par code, commandes son/visuel, ressources. |
| SQLite | `local/storage.mjs` : `rooms.sqlite` (records acteur/clé et alarmes), transactions, WAL, reprise. Des fichiers complémentaires Music Studio sont gérés par ses services locaux. `local/update.mjs` et lanceur gèrent sauvegarde et retour arrière. |
| Diagnostic | `local/diagnostics.mjs`, `public/diagnostic-report.js`, panneau prévol de la régie. |

## Boucle d'une soirée

La régie crée/récupère une soirée temporaire, sélectionne un jeu puis les playlists compatibles. Le serveur prépare les questions, autorise les commandes de manche, distribue seulement l'état public (et l'état nominatif du joueur à sa propre connexion). Le moteur commun valide les réponses, calcule les scores et produit les classements. Les solutions restent privées jusqu'à leur révélation : `publicGame` et les projections spécialisées sont les frontières à contrôler. La TV consomme l'état et présente le spectacle, elle n'est pas l'arbitre. Les joueurs répondent sur téléphone. Les anciennes sauvegardes de buzzers USB restent dans l’historique et ne pilotent plus la TV ni la régie. La répétition utilise une instance et un dossier séparés. Les huit modes actifs sont Blind test, Bingo, Frise, Reprises, La bonne pochette, Dernier survivant, Maillon faible et Tyrolien ; les anciens modes Cinéma musical et Une seconde sont archivés/retirés de la sélection.

### Maillon faible

Pour les cycles de six extraits, le serveur calcule le bonus sur la somme des bonnes réponses depuis la dernière banque ou erreur. Il ajoute 10 % par réussite à partir de la deuxième, jusqu’à 50 %. Le montant à risque inclut le bonus. Le serveur retire donc le bonus précédent avant de recalculer la prime. Une absence ou une erreur vide le pot. Le transfert final et le bouton « Sécuriser » créditent le même montant une seule fois. Les anciens cycles de trois restent compatibles.

### Source musicale et Tyrolien

La régie transmet `scope` avec les filtres à `/api/library/candidates`. La valeur `all` désigne le catalogue complet, `imports` les références importées et fichiers associés, `mp3` les fichiers locaux disponibles. Sans ce paramètre, Music Studio conserve son réglage. Le serveur applique la source avant le regroupement des doublons. « Croiser » exige une correspondance dans chaque famille de filtres. Le comptage sur demande lit les fiches. Le lancement vérifie les extraits.

Les huit jeux musicaux utilisent une préparation commune dans la régie. Elle active le son, donne la priorité aux extraits disponibles et décode chaque URL une seule fois par vérification. Les contrôles manuels du Blind test, des pochettes et des duos suivent le même parcours. Chaque essai audio dure au maximum 8 secondes. L’animateur peut annuler la vérification, limitée à 45 secondes. La création de partie prend ensuite le relais avec son propre délai de 12 secondes.

Le Tyrolien demande quatre choix distincts et au moins un extrait jouable. La réserve visée de 40 morceaux reste facultative. Chaque autre jeu conserve son seuil de lancement.

Dans le Tyrolien, `losers` contient toutes les équipes en faute et `loser` reste renseigné pour une montée unique. Une chute simultanée donne le même rang aux équipes concernées. Le champ `draw` distingue une égalité finale d’une partie interrompue.

## Guides de référence

- Règles / parcours : [cahier des charges](../CAHIER-DES-CHARGES.md), [Moteur et soirée](PLATEAUX-ET-CYCLE-SOIREE.md), [navigation](navigation-soiree.md).
- Réseau : [chantier 01](STABILISATION-01-RESEAU.md), [synchronisation](FIABILISATION-SYNCHRONISATION.md), [chargement](STABILISATION-02-PERFORMANCES.md).
- Grand Soir : [production](GRAND-SOIR-PRODUCTION.md), [identité](IDENTITE-GRAND-SOIR.md), [révélations](REVELATIONS-TV.md), [audio](FIABILISATION-AUDIO.md), [cartoucheur](cartoucheur.md).
- Music Studio : [guide](music-studio.md), [analyse MP3](music-studio-analyse-mp3.md), [automatisation](music-studio-automation.md), [karaoké](music-studio-karaoke.md), et documents `music-studio-*.md`.
- Stockage et maintenance : [soirées temporaires](SOIREES-TEMPORAIRES.md), [installation/mise à jour](INSTALLATION-MAINTENANCE.md), [validation Batocera](../BATOCERA-VALIDATION.md), [préparation](STABILISATION-04.md).

## Démarrage et vérification

Dans le dépôt installé sur le serveur, sans soirée en cours : `git pull --ff-only origin show-experience` puis `npm ci --omit=dev` et `node dev.mjs --port 3000` ou le lanceur supervisé `node scripts/launcher.mjs --port 3000`. L'adresse locale de la régie est `/`, joueurs `/join`, TV `/tv`, cartoucheur `/cartoucheur`. Conserver les dossiers de données (`DECLIC_DATA_DIR` si configuré, sinon `.declic-local/` et dossier de répétition distinct). Ne pas lancer deux instances concurrentes sur les mêmes données ; ne pas copier un fichier SQLite actif isolément. Les procédures propres au chroot et aux services sont dans les guides ci-dessus.

`npm run check` vérifie la syntaxe des modules applicatifs (hors code vendor et fichiers générés), compile et importe le bundle local, puis lance tous les fichiers `tests/*.test.mjs`. `npm run audit:local` contrôle les vulnérabilités des dépendances de production et nécessite Internet. Les scénarios Chromium de la CI et les tests de charge `tests/realtime-load.mjs` ne sont pas inclus dans cette commande. FFmpeg est requis pour les tests audio réels, et Node 22 pour la cible officielle. Ne pas lancer les scénarios contre une soirée réelle.

## Dépannage : rapport sans données sensibles

Dans le salon ou la préparation, ouvrir **Vérification avant la soirée**, puis **Télécharger le diagnostic**. Le rapport JSON regroupe état réseau courant, ressources du processus, niveaux (information, avertissement, critique), compteurs d'incidents HTTP/WS, erreurs de commande de jeu, médias manquants, erreurs de vérification SQLite, événements récents (120 maximum, en mémoire, répétitions regroupées) et compteurs d'erreurs du navigateur de la régie, indicateurs audio et sélection musicale. Il ne contient pas les noms, jetons, URL ou chemins des joueurs et médias. Il est disponible uniquement à une régie autorisée pour la soirée active. Les compteurs réseau décrivent les salons encore présents ; le journal ne survit pas à un redémarrage. Le rapport ne prouve ni lecture physique du son ni affichage réel sur la TV ; il ne collecte pas les erreurs JS des autres appareils. Ne pas partager le journal brut de démarrage (codes de configuration).

Si le serveur est indisponible, vérifier service, port, connexion et espace disque ; effectuer une répétition avec un téléphone et une TV après mise à jour. Pour un code/QR manquant, vérifier que le salon répond et que les appareils sont sur le même LAN. En cas d'échec audio, vérifier sortie choisie et dossier des extraits ; ne pas vider la bibliothèque. En cas de panne SQLite, arrêter proprement et suivre la procédure de sauvegarde/restauration.

## Périmètre du chantier 05

Le code des anciennes interfaces `public/solo.html` et `public/solo.js`, non distribuées par le build, a été retiré ; l'URL historique reste redirigée vers l'accueil et les tests du moteur solo conservés. Les prototypes documentés, données historiques de quiz, ressources artistiques et laboratoires restent conservés. Les grandes CSS et modules Music Studio ne sont pas réécrits : leur découpage exige des vérifications visuelles et fonctionnelles spécifiques. La dépendance serveur `ws` est mise à jour indépendamment des outils Cloudflare de développement.

### Music Studio — réparation par import Deezer
Sur une playlist, le studio utilise le traitement par lots existant si des détails manquent. Une référence identique peut compléter une fiche sans changer son identifiant. Les conflits et sélections manuelles restent protégés. Le bilan compare les données disponibles avant et après import, sans tester la lecture à distance. Le bouton « Original et reprises » utilise les relations MusicBrainz et leur cache. Les vérifications d’identité, d’identifiants ou d’année consultent aussi les relations des titres studio disposant d’un ISRC. Une proposition nécessite confirmation et présence des deux titres dans la bibliothèque.
