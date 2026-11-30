# DÉCLIC PARTY — Cahier des charges consolidé

**Version 1.0 — proposition à valider — 30 novembre 2026**

## 1. Objet et méthode

Confronter les attentes recueillies dans l'étude internationale précédente (joueurs, animateurs, prestataires et organisateurs) au code réellement accessible sur GitHub. Conserver les fonctionnalités utiles, réparer les écarts et ajouter uniquement ce qui améliore les soirées musicales. Les conclusions de l'étude sont qualitatives et ne représentent pas un sondage mondial.

Référence auditée : `tommcol/declic-party`, branche `show-experience`, commit `e87812e9dab051f0373847656e76e16fb9735ea5`. La branche `main` (`1d88691edbbc299b883f90b3f7527b5b6dbe80a2`) est incluse dans son historique : 79 commits d'avance, aucun retard lors de la comparaison. Les fichiers d'application, moteur, réseau, stockage, catalogue, audio, plateau, équipes, roulette, répétition et tests ont été examinés par sections via GitHub. L'arborescence et la comparaison des branches ont été obtenues. Il ne s'agit pas d'une lecture exhaustive de chaque ligne, de chaque fichier de données et de chaque asset. Aucun test de cette session n'a été exécuté : le conteneur ne résout pas github.com et aucun résultat Actions n'a été retourné pour show-experience. Les rapports de tests antérieurs sont identifiés comme tels. Aucun changement de code, de données ou de branche n'a été effectué.

### Référentiel

- [Comparaison des branches](https://github.com/tommcol/declic-party/compare/main...show-experience)
- [Cahier des charges historique](https://github.com/tommcol/declic-party/blob/e87812e9dab051f0373847656e76e16fb9735ea5/CAHIER-DES-CHARGES.md)
- [Campagne de validation open source](https://github.com/tommcol/declic-party/blob/e87812e9dab051f0373847656e76e16fb9735ea5/docs/VALIDATION-MISSION-OPEN-SOURCE.md)
- [Code interface](https://github.com/tommcol/declic-party/blob/e87812e9dab051f0373847656e76e16fb9735ea5/public/app.js) ; [moteur](https://github.com/tommcol/declic-party/blob/e87812e9dab051f0373847656e76e16fb9735ea5/public/engine.js) ; [moteur réseau](https://github.com/tommcol/declic-party/blob/e87812e9dab051f0373847656e76e16fb9735ea5/src/worker.js).

Statuts : **C** = code présent, conserver et tester ; **A** = amélioration ou anomalie statique identifiée ; **V** = vérification indispensable, pas de défaut prouvé ; **N** = nouveauté non identifiée dans les parties lues, à confirmer avant développement. Priorité P0 = fiabilité/équité, P1 = qualité et ergonomie, P2 = enrichissement facultatif. Aucun statut C n'est une validation utilisateur. Les cibles et règles nouvelles sont des propositions.

## 2. Invariants du produit

Application exclusivement musicale, usage privé, hébergement local Node.js/SQLite sur Batocera, sans télécommande dédiée et sans intervention sur Cloudflare. Une identité et une inscription par soirée, trois interfaces synchronisées. TV : plateau fixe 1920 × 1080, ratio 16:9, aucune page qui défile. Smartphone : une action claire et retours immédiats. Régie : commandes essentielles visibles et maîtrise des imprévus. Objectif de 300 joueurs simultanés à valider sur matériel réel. Ne pas modifier les règles, les options validées, les données existantes ni privilégier un jeu sans accord. Les neuf jeux actifs sont Blind test, Bingo musical, Frise musicale, Reprises, Cinéma musical, Pochettes, Dernier survivant, Maillon faible et Tyrolien. L'écoute progressive 1/2/5/10 s est un mode du Blind test, non un dixième jeu.

## 3. Registre des écarts concrets

| ID | Constat statique et preuve | Conséquence / décision proposée | Critère de recette |
|---|---|---|---|
| E01 | `src/tyrolien-game.js:39–59` démarre directement la prochaine question, `public/app.js:2468–2470` charge l'audio si une partie est déjà en cours. `startStudioRound:1837–1854` attend, lui, le décodage. La Frise appelle `ensureAudio` avant `timeline-next` (`app.js:2855`). | Risque de chrono ouvert avant lecture dans les transitions automatiques Tyrolien si le chargement excède le compte à rebours. Reproduire, puis créer une barrière audio commune sans changer les règles. | Simuler un extrait lent/illisible en milieu de partie : aucune réponse notée avant disponibilité du son ; remplacement, annulation ou nouvelle préparation sans pénalité. |
| E02 | `src/tyrolien-game.js:119–124` retire les manches au-delà de 20 de `history`, conserve des agrégats individuels dans `archivedStats`. `public/engine.js:155–172` archive `history` ; `musicPerformance:179` et `eveningDistinctions:195` exploitent les manches. | Historique détaillé des premières manches d'un long Tyrolien non conservé dans ce chemin ; risque avéré par lecture pour les analyses dépendantes des anciennes manches, même si les agrégats individuels sont conservés. Stocker l'historique complet à part et limiter seulement les messages réseau. | Jouer 25+ manches : archive 25+ entrées, analyses musicales et distinctions comptent la première manche, reconnexion et charge stables. |
| E03 | `public/app.js:882–894` calcule le taux de réussite avec correct + wrong + absent. `public/engine.js:276–315` compte `partial` séparément. | Le taux affiché peut être gonflé quand le titre ou l'artiste seulement est trouvé. Clarifier taux complet et partiel ; employer `played` pour le taux complet. | 1 complète, 1 partielle, 1 fausse, 1 absente = 25 % complètes, 25 % partielles, 50 % au moins partielles. |
| E04 | `public/engine.js:698–718` utilise l'index du joueur + 1 pour la place individuelle de Frise, alors que `eveningGameResult:109–121` traite les ex æquo ; le tri final utilise score et temps. | Les égalités strictes peuvent recevoir deux places différentes sur téléphone. Utiliser le même calcul de rang partout. | Deux joueurs de même score et temps obtiennent la même place dans téléphone, régie, TV et archive. |
| E05 | `public/engine.js:661` ajuste le score sans stocker de motif dans cette action. | Une correction manuelle peut ne pas être justifiable avec le seul historique des manches. Auditer les chemins d'ajustement, puis journaliser valeur précédente, nouvelle valeur, motif, partie et heure. | Ajustement explicite et réversible, aucune divergence entre résultats et archive, aucun recalcul en double. |
| E06 | `.github/workflows/check.yml:3–8` déclenche sur `main` ou PR vers `main`, pas sur push `show-experience`. L'API Actions n'a retourné aucun run pour cette branche. | Automatiser les tests Node 22 et build local de la branche réellement utilisée ; garder les tests spécialisés en complément, sans déploiement Cloudflare. | Chaque nouveau commit de la branche active lance les vérifications et donne un statut ; échec bloquant avant fusion/promotion. |
| E07 | `public/app.js:170–178`, `3031–3092` : historique de morceaux dans localStorage du navigateur animateur ; sélection favorise titres inédits, accepte des titres déjà joués si nécessaire. | Fonction présente, mais l'absence de doublons à travers changement de navigateur n'est pas garantie par ce mécanisme. Centraliser l'historique de soirée si le scénario réel le nécessite ; expliciter les répétitions volontaires. | Après reprise depuis autre navigateur, titres déjà joués connus ; avertissement si catalogue frais insuffisant. |
| E08 | `public/app.js:554–577` : Dernier survivant éliminé passe en spectateur et ne peut plus répondre. `1688–1712` : Maillon faible éliminé en suivi. | Ce n'est pas un bug des règles actuelles, mais une attente utilisateur non satisfaite : éviter l'ennui. Proposer pronostics/réponses hors compétition dans un espace distinct ; à valider. | L'éliminé a une activité facultative sans pouvoir influencer scores, classement ou éliminations ; comparaison utilisateur. |

## 4. Matrice fonctionnelle consolidée

Les chemins sont relatifs à la révision auditée. Les lignes C/V ne justifient pas de redéveloppement par principe. Les nouveautés P2 sont écartées du premier lot.

| ID | Attente | État, référence | Exigence / recette | Priorité |
|---|---|---|---|---|
| F01 | Ouvrir/reprendre la soirée | C — app.js:1915–2007 | Créer, reprendre, réutiliser ; nouveau code et configuration propre ; reprendre après redémarrage. | P0 |
| F02 | Inscription simple QR et code | C — app.js joinScreen, connect | Sans installation ; erreur claire ; avatar et pseudo conservés ; Android/iOS. | P0 |
| F03 | Reconnexion transparente | C/V — app.js:2356–2530, worker.js:630–710 | Reconnexion après veille, Wi-Fi coupé, changement d'écran ; réponse déjà reçue conservée. | P0 |
| F04 | Équipes libres/auto/manuelles | C — teams.js, team-ui.js | Répartition équilibrée ; Tyrolien 2–6 ; autres limites selon règles existantes ; tester tailles impaires. | P0 |
| F05 | Arrivées avec avatar | C — show.js:139–181 | Arrivées simultanées sans surcharge ; montrer les noms, animations non bloquantes. | P1 |
| F06 | Choix du jeu et playlist | C/V — app.js MUSIC_GAMES, setup, selection | Audit de parcours réel ; choix du jeu, règles/univers, playlists, participants puis lancement conformément aux décisions validées. | P1 |
| F07 | Roulette et STOP | C — roulette.js et tests/browser-roulette.mjs | Même secteur visible et appliqué ; un seul STOP ; reprise et vote à égalité. | P0 |
| F08 | Vote des catégories puis playlists | C — docs/FIABILISATION-ROULETTES.md | Nouveau bulletin de vote sans votes hérités ; compatibilité des playlists. | P0 |
| F09 | Favoris et historique | C — app.js:139–178, 3714–3777 | Recherche, favoris, récentes, sélectionnées, mémorisation. | P1 |
| F10 | Éviter les répétitions | A — E07 | Éviter titres déjà joués, fallback clairement indiqué. | P1 |
| F11 | Diversité générationnelle | C/V — library.js, filtres | Années 1960 à aujourd'hui ; vérification des catégories et équilibre lorsque demandé. | P1 |
| F12 | Années, genres, versions corrects | V — library-master, corrections, catalog.js | Mesurer couverture et vérifier les titres jouables, les années et versions ; pas d'invention de métadonnées. | P0 |
| F13 | Liens audio persistants | C/V — library.js, music-library.js | Conserver références ; tester disponibilité actuelle des extraits et correction après erreur fournisseur. | P0 |
| F14 | Contrôle d'extraits et réserves | C — app.js:2208–2238 | Décode, refuse silence, sélectionne réserve valide ; information de régie. | P0 |
| F15 | Son prêt avant chaque manche | A — E01 | Handshake commun, y compris transitions automatiques et reprise. | P0 |
| F16 | Volume homogène | C/V — audio.js:45–153 | Contrôles distincts extrait/ambiance/effets ; test auditif sur matériel réel ; aucune saturation. | P1 |
| F17 | Préchargement | C — audio.js:116 et app.js:2545–2555 | Préparer extrait suivant ; annuler les chargements obsolètes et conserver les limites mémoire. | P0 |
| F18 | Pause et reprise | C/V — engine.js:547–548 | Conserver chrono et audio ; reprise synchronisée ; tester chaque jeu. | P0 |
| F19 | Relancer/annuler/remplacer une manche | A/V — engine.js:614–664 ; Tyrolien skip | Uniformiser opérations d'incident, séparer annulation et fin de partie ; pas de double score, pas de répétition forcée de réponse connue. | P0 |
| F20 | Réponses hors délai/doublons | C — engine.js:599–610, worker.js:752–795 | Vérification serveur, question courante, un essai sauf joker/mode prévu ; test réseau. | P0 |
| F21 | Retour réponse personnelle | C/V — worker.js:443–460, app.js phoneScreen | Confirmation et état d'attente clairs dans tous les jeux ; ne jamais afficher la solution avant la révélation. | P0 |
| F22 | Temps serveur | C/V — local/server.mjs, worker.js | Chrono commun, mesure depuis réception ; tester latence et changements de visibilité. | P0 |
| F23 | Barèmes de jeu | C/V — engine.js:425 | Vérifier rapidité, série, réponses partielles, jokers ; aucune modification de règle sans accord. | P0 |
| F24 | Points de soirée | C — engine.js:73–150, evening-scores.test.mjs | Barème 100/70/50/30 pour place et contribution ; zéro si aucune contribution ou partie interrompue ; vérifier toutes égalités et équipes. | P0 |
| F25 | Égalités et classement | A — E04 | Même rang dans les trois interfaces et archives ; appliquer règles de départage validées. | P0 |
| F26 | Corrections de scores | A — E05 | Journal de correction explicite et réversible. | P0 |
| F27 | Distinctions | C/V — engine.js:195–275 | Éligibilité, minimum de données et ex æquo ; confidentialité et pertinence. | P1 |
| F28 | Statistiques fiables | A — E02/E03 | Dénominateurs corrects, historique complet, distinguant partiel/faux/absent. | P0 |
| F29 | Régie : état des joueurs | C/V — app.js:1017–1115, worker.js:380–430 | Inscrits/connectés/actifs/ayant répondu/absents ; recherche/pagination à 300 ; pas de déplacement de commandes essentielles. | P1 |
| F30 | Assistant micro | C — app.js:1033–1114 | Records, égalités, séries, remontées ; vérifier les doublons, pas de révélation anticipée ni de fait inventé. | P1 |
| F31 | Régie : maîtrise des transitions | C/V — app.js:869–881, 1395–1418 | Modes manuel/automatique présents ; mode assisté comme usage par défaut à étudier, sans surcharge de réglages. | P1 |
| F32 | Contrôle TV | C — app.js:1224–1271, spectacle.js | Aperçu et diffusion manuelle/auto, pas de résultat privé diffusé avant verdict. | P1 |
| F33 | TV fixe | C/V — screen.js:1–54 | 1920 × 1080, scale to fit ; aucun défilement/chevauchement ; contrôler la lisibilité à distance, 4:3 et 4K. | P1 |
| F34 | Décors et événements | C/V — show.js:340–577, show.css | Vérifier les neuf univers, chaque état et chaque animation ; pas d'effet générique systématique, animations non bloquantes. | P1 |
| F35 | Accessibilité | C/V — show.js mouvement réduit, aria et libellés | Tests contraste, taille, couleur + texte, clavier, lecteur d'écran, motricité, son facultatif. | P1 |
| F36 | Participation des éliminés | N — E08 | Activité facultative indépendante du classement ; valider avec utilisateurs. | P2 |
| F37 | Chant collectif | N/V — audio.js lecteur | Évaluer un bouton prolonger en dehors des manches notées et uniquement si extrait autorisé disponible. | P2 |
| F38 | Profils musicaux individuels | A/N — musicPerformance agrégée, personalAwards | Profil par genre/décennie avec taille d'échantillon ; pas de conclusion sur deux chansons. | P2 |
| F39 | Difficulté adaptative | N/V — difficulty et statistiques existantes | Proposition de recommandation à l'animateur ; aucune manipulation de difficulté en cours de jeu. | P2 |
| F40 | Clôture et archive | C — worker.js:189–307, app.js:2999 | Archive persistante, export JSON, distinction suppression/clôture ; vérifier sauvegarde/restauration. | P0 |
| F41 | Carte souvenir | N | Facultative, locale, sans publication automatique ; réutiliser données fiables. | P2 |
| F42 | Avis joueur/animateur | N | Mini-formulaire facultatif, local, résultats agrégés, non lié au classement. | P2 |
| F43 | Mystère musical fil rouge | N | Expérience facultative, sans perturber les jeux ni ajouter une complexité de régie. | P2 |
| F44 | Mode répétition | A — local/rehearsal.mjs, docs/LABORATOIRE-REPETITION.md | Étendre aux neuf jeux ; scénarios dirigés, incidents, données séparées. | P1 |
| F45 | Charge réelle 300 | V — scripts/check-local-load.mjs | Tester huit paliers, Wi-Fi et serveur physique ; durée soirée, rafales, mémoire et délais. | P0 |
| F46 | Tests automatiques de branche | A — E06 | Tests automatiques avant promotion ; logs de résultats et rapport de régression. | P0 |
| F47 | Compatibilité et réversibilité | C/V — BATOCERA-VALIDATION.md | Node 22, SQLite, sauvegarde, restauration ; aucun changement Cloudflare. | P0 |
| F48 | Régie sans défilement permanent | V — app.js renderDesk, show.css | Vérifier l'écran de régie à la résolution réelle ; commandes de manche fixes, détails secondaires paginés ou onglets. | P1 |

## 5. Recette spécifique des neuf jeux

| Jeu | Présent / preuve | À renforcer ou vérifier | Scénario de validation |
|---|---|---|---|
| Blind test | QCM, saisie, buzzer et écoute progressive ; points titre/artiste, confirmation compacte ; engine.js, app.js, challenges.test.mjs | Équité des modes de score ; variantes de réponse ; partial ; reveal ; reprise après incident. | Bon/faux/partiel/absence, égalité, joker, mode progressif 1/2/5/10, deux réseaux. |
| Bingo musical | 16 titres, grille distincte, marquage automatique à la révélation, milestones, première ligne possible ; engine.js:438–464, tests/evening-scores.test.mjs | Confirmer le sens des points de reconnaissance vs ligne ; lisibilité et célébrations ; ne pas ajouter de mode auto déjà présent. | Première ligne, double/triple Bingo, ex æquo, arrêt sur première ligne, aucune réponse, reconnexion. |
| Frise musicale | Mode collectif et individuel, années égales, test confidentialité, tri et placement ; engine.js:324–350, 518–546, 645–659 | Égalités E04 ; vérifier années des sources et clarté du verdict. | Même année, deux positions valables selon règles, deux scores/temps égaux, titre sans année exclu, extrait indisponible. |
| Reprises | Appariement original/reprise, exactArtist et platines ; catalog.js, app.js:619–643, docs/SUIVI-TV-PAR-JEU.md | Qualité des paires et des extraits, distinction des versions et année ; révélation des deux artistes. | Original et reprise corrects, version live/remix, fournisseur absent, choix non ambigu. |
| Cinéma musical | Écran projection et confidentialité avant verdict ; app.js, challenges.test.mjs | Uniformiser titres d'œuvres et faux choix plausibles ; séparer film/série/générique. | Titres proches, œuvres homonymes, bandes originales, réponse absente. |
| Pochettes | Quatre images, repères, prévalidation, choix privé et reveal ; app.js:644–684, tests/challenges.test.mjs | Nettoyage des doublons d'édition ; lisibilité à distance et sur téléphone. | Image manquante, deux éditions quasi identiques, joker, révélation et vote. |
| Dernier survivant | Vies, bouclier, éliminations simultanées et retour à une vie ; engine.js:465–485, app.js:554–577 | Traitement des éliminés à valider ; vérifier départages et cohérence des bilans. | Tous éliminés simultanément, dernier survivant, plusieurs en lice fin des questions, joueur déconnecté. |
| Maillon faible | Points à risque, sécurisation, vote et départage ; engine.js:486–515, 640–654, app.js:1688–1712 | Lisibilité de la chaîne et activité secondaire ; tester vote vide/égalité. | Points bancarisés, erreurs, égalités de vote, absence, joueur éliminé, fin interrompue. |
| Tyrolien | 2–6 équipes, classement par proportion puis temps, dernière équipe monte, chute après dépassement, 4 premières places et attaque ; src/tyrolien.js, tyrolien-game.js | E01/E02 ; validation de six paliers et chute au 7e selon réglages ; attaques répétées à discuter, pas de changement arbitraire. | Équipes inégales, égalité en tête/dernière, vote d'attaque égal/vide, 25+ manches, chute et victoire, perte réseau. |

## 6. Plan de réalisation proposé

### Lot 1 — Confiance et fiabilité (P0)

E01 à E06 en premier. Ajouter des tests ciblés reproduisant chaque écart, corriger par petits commits réversibles, vérifier la non-régression des règles de tous les jeux. Ensuite incidents audio/réseau, historique et audit des scores et métadonnées. Livrable : preuves de recette, pas simplement un écran modifié.

### Lot 2 — Répétition et validation réelle

Étendre le laboratoire à neuf jeux, compléter les scénarios d'incident. Campagne 3, 10, 20, 30, 50, 100, 200, 300 joueurs. Tests en réseau local et sur Batocera, mobiles Android/iOS, TV et PC. Les simulations n'équivalent pas à 300 appareils physiques. Rapport de mesure par jeu et phase, avec p50/p95/p99, erreurs et délai de confirmation. Cibles proposées à valider : aucune réponse acceptée perdue ni comptée deux fois, p95 confirmation inférieur à 500 ms et délai TV inférieur à 1 s sous charge cible ; mesurer la charge au lieu de déclarer acquise la compatibilité. Tester aussi la vitesse réelle de préparation musicale et les pertes Internet du fournisseur.

### Lot 3 — Expérience de soirée (P1)

Rejouer les trois interfaces avec des personnes de niveaux différents ; mesurer le nombre de manipulations de régie, la lisibilité, les temps morts et les animations. Priorité aux petits ajustements des neuf univers existants, pas à une réécriture graphique. Définir les éléments qui ne doivent jamais bouger et les effets spécifiques à chaque phase. Tester l'assistant dans une soirée complète.

### Lot 4 — Enrichissements (P2)

Après validation des trois lots précédents, soumettre des maquettes d'activité hors compétition pour les éliminés, profil musical personnel et mini-sondage local. Évaluer les variantes facultatives (prolonger un extrait, mystère fil rouge, carte souvenir) une par une. Refuser toute nouveauté qui augmente fortement les clics, les temps morts, la consommation de mémoire ou les risques de règles ambiguës.

## 7. Charge et preuves existantes

Le [rapport de campagne](https://github.com/tommcol/declic-party/blob/e87812e9dab051f0373847656e76e16fb9735ea5/docs/VALIDATION-MISSION-OPEN-SOURCE.md) annonce 137 tests Node réussis sur une révision antérieure, 12 000 trajectoires de roulette, 2 000 scénarios de propriétés et des essais Chromium. À 300 joueurs simulés sur Linux, 15 manches : 4 500 confirmations ; p95 avant optimisation 3 875,7 ms, après 815 ms ; délai TV maximal 830 ms après optimisation ; 5 reconnexions provoquées, aucune erreur/déconnexion inattendue annoncée. Ce sont des mesures du rapport, pas des essais exécutés lors de cet audit. Les mesures de ressources incluent serveur et clients simulés dans le même processus. Répétition et mesures réseau sont concentrées sur le Blind test. Matériel, Wi-Fi et extraits réels non validés.

## 8. Recette de satisfaction proposée

Après chaque lot, distinguer code présent / tests automatisés réussis / essai réel / validation utilisateur. En soirée, observer temps d'entrée, nombre d'incidents, temps morts, taux de réponses reçues, erreurs de score, perception de l'équité, satisfaction par jeu et facilité d'utilisation de la régie. Ne pas confondre nombre de bonnes réponses avec plaisir. Un retour joueur facultatif et anonyme par défaut peut comporter une note globale, le jeu préféré, un problème et une suggestion ; aucun compte externe ni donnée personnelle inutile.

## 9. Décisions restant à valider

- Référence de développement : show-experience pour les prochains chantiers ; ne pas fusionner main sans recette.
- Ordre des lots et objectifs de performance proposés.
- Journal d'ajustement des scores et comportement des manches annulées/relancées ; préciser la règle de classement de toute partie interrompue, actuellement zéro point de soirée.
- Traitement des joueurs éliminés, profondeur des profils, sondage et nouveautés P2.
- Conservation de l'historique complet et règle d'évitement des répétitions en cas de catalogue insuffisant.

**Aucun développement nouveau n'est validé ou publié par ce document.** Les constats statiques doivent être reproduits lorsque possible, les règles inchangées hors accord et les tests physiques restent nécessaires. Le document est une base de travail et non un audit exhaustif terminé.
