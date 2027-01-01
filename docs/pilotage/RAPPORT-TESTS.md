# Rapport des tests

## 1er janvier 2027 — Invitations Windows

Base 9f74c4d, Node 24, données temporaires. npm ci --omit=dev, npm run check (263 fichiers, compilation et 485/485 tests), audit local (0 vulnérabilité) et 22 tests ciblés réussis. Requête HTTP locale contrôlée : réponse sûre sans interface réseau détectable et formulaire joueur accessible. La recette navigateur a été adaptée pour vérifier le lien LAN et l’inscription par cette adresse ; Chromium et l’énumération des interfaces sont indisponibles dans cet environnement. Après intégration de 0e2e0e0 (préparation des huit jeux), 30 tests ciblés régie/interface/invitation/sélection et compilation réussis ; suite générale non rejouée sur la fusion. À valider sur Windows avec un smartphone et le pare-feu privé.

## 1er janvier 2027 — Préparation des huit jeux musicaux

Base 9f74c4d. 482 tests réussis, audit local sans vulnérabilité signalée. Chromium à 1280 × 720 avec trois figurants et 48 titres fictifs a validé sur chaque jeu l’annulation pendant un chargement bloqué, la relance et la création de partie, avec une seule requête par URL pendant la relance. Les trois contrôles manuels ont aussi été annulés. Le délai de 45 secondes est testé avec une horloge simulée. Le scénario régie et TV a réussi au second passage après un délai dépassé sur le bouton Compétition. Aucun test sur le PC de l’animateur ni sur son catalogue réel.

## 1er janvier 2027 — Préparation du Tyrolien

Base 88b4805, données temporaires. 481 tests sur 481 réussis et audit local sans vulnérabilité signalée. Chromium a validé le lancement par équipe, puis l’annulation et la relance individuelle avec cinq sources simulées, quatre retenues et une bloquée. Une seule requête par source sur la relance. Le passage suivant au Blind test a dépassé son délai lors du premier essai pendant les autres tests. Le parcours complet a réussi séparément. Aucun essai sur le catalogue ni le matériel réels.

## 1er janvier 2027 — Bonus du Maillon faible

Base 443c7d9, Node 24. 480 tests généraux réussis, aucune vulnérabilité signalée par l’audit local. Après ajustement des textes, 12 tests ciblés réussis et scénario Maillon faible rejoué dans Chromium en affichage mobile. Vérification du bouton à 187 points dont 17 de bonus, du score serveur et de la confirmation après rechargement. Source sonore synthétique. Pas d’essai physique.

## 1er janvier 2027 — Fin du Tyrolien par élimination

Base 0f3e2f3, Node 24, données temporaires. Après correction d’un nom de variable du test serveur et adaptation de son délai à la manche ajoutée, 477 tests sur 477 passent avec npm run check. Audit local sans vulnérabilité signalée. La régie et la TV passent au troisième tour avec deux extraits. Les contrôles couvrent aussi la vingtième manche, 33 manches avec trois titres, la sélection unique et l’arrêt manuel. Dix simulations complémentaires de deux à six équipes, avec et sans attaque, terminées en 46 à 75 manches après les chutes. Aucune donnée réelle consultée, sans essai physique Windows ou Batocera.

## 1er janvier 2027 — Sources musicales et Tyrolien

Base 6f1abd4, Node 24, données temporaires. Après correction du scénario automatique qui attendait un départage au temps, npm run check a validé 475 tests sur 475. Les 72 contrôles ciblés passent avec les derniers ajustements du classement partagé et du cinéma sans MP3. Chromium a validé la préparation en régie, le changement de source et le comptage sur demande. Audit local sans vulnérabilité signalée. Aucun essai physique Windows ou Batocera ni contrôle du catalogue réel.

## 1er janvier 2027 — Music Studio, sources de secours

Base a5a8537, Node 24, données isolées. Check général : compilation/syntaxe OK, 472/473 ; gestionnaire Windows en échec sans métadonnées Git dans le dossier reconstruit. Révision locale de test créée, puis 40/40 tests ciblés (Windows inclus) réussis sur les derniers changements. Audit npm : zéro vulnérabilité. OMDb et Deezer simulés ; aucun enrichissement réel déclenché. Voir REPRISE-MISSION.md pour les limites.

## 1er janvier 2027 — Retrait des buzzers USB

Base 758ea47 modifiée. npm ci --omit=dev, npm run check (260 fichiers, compilation et 471/471 tests), npm run audit:local sans vulnérabilité. Chromium 131, browser-host-preparation avec une ancienne configuration USB, régie et TV, vérification des équipes et du QR. Tests de récupération des anciens états en stockage temporaire. Pas de test physique.

## 1er janvier 2027 — Réponses au clic

Base e483869 modifiée, Node 24. Installation de production, compilation, 470/470 tests et audit sans vulnérabilité. Simulation réseau avec 300 réponses et 300 reconnexions. Parcours Chromium mobile vérifiés par étapes, dont Blind Test, Tyrolien, conversion de la saisie et double clic. Le test de rejeu des Reprises cherchait une playlist absente par conception, scénario adapté. Pas de test physique.

## 1er janvier 2027 — Tyrolien

Base 691791b modifiée, Node 24.24.0, données temporaires. npm ci --omit=dev, npm run check (259 fichiers, compilation et 464/464 tests), npm run audit:local sans vulnérabilité. 5 456 combinaisons supplémentaires de deux à six concurrents. Animations désactivées dans deux scénarios réseau qui enchaînent immédiatement, protection de la montée testée séparément. Pas de test physique.

## 31 décembre 2026 — Karaoké autonome

c45aba9, Node 24, données temporaires. npm ci --omit=dev réussi. npm run check a validé syntaxe, compilation et 459/460 tests. Le test local-server a dépassé 34 s puis réussi seul en 29,2 s. Audit local sans vulnérabilité. 12 tests ciblés et intégration PartyRoom réussis. Chromium, régie 1280 × 720, téléphone simulé 360 × 740 et fenêtre TV avec MP3 silencieux de 10 s. Parcours par lien de participation, acceptation, essai privé, lecture, pause, déplacement, redémarrage, arrêt et retour. Catalogue vide et accès Music Studio vérifiés. Aucun scan physique, essai de charge ou écoute en salle.

## 31 décembre 2026 — Music Studio

Base show-experience 1489533, Linux Node 24.24.0, installation des dépendances de production en dossier temporaire, npm run check 458/458, audit:local 0 vulnérabilité. Chromium 131, browser-solo-studio réussi à 1280 × 720 et 1920 × 1080, commandes sur neuf titres, MP3 silencieux et texte de test. Sur 100 cas synthétiques de référence périmée avec fournisseur simulé, 0 candidat avant, 100 après. Ce test ne mesure ni les validations automatiques ni la disponibilité des médias réels. Catalogue personnel, Windows et Batocera non testés.

## 31 décembre 2026 — Modes, préparation, jeux et scores

Linux Node 24.24.0, base 890821f avec modifications. npm ci --omit=dev, npm run audit:local (0 vulnérabilité signalée), npm run check (254 fichiers, 455/455). Chromium avec stockage temporaire, parcours browser-host-modes, browser-evening-lifecycle, browser-host-preparation, browser-reprises et browser-bingo-first-line réussis. Vérification des remplacements audio simulés, du bilan individuel et de la confidentialité des corrections de Frise. Pas de mesure de gain de temps, de charge à 300 ni de test physique sur cette version.

## 31 décembre 2026 — Régie en direct

Base 8e0e203 avec le bandeau, Linux Node 24.24.0. npm ci --omit=dev réussi, npm run check (454/454), npm run audit:local (0 vulnérabilité signalée). tests/host-live.test.mjs couvre confidentialité, temps, résultats et enjeux. tests/browser-host-preparation.mjs réussi sous Chromium avec données temporaires, deux bonnes réponses simulées, changement d’onglet, retrait au verdict et commandes en 1280 × 720 et 1920 × 1080. Pas de test physique ni de charge sur cette version.

## 30 novembre 2026 — Lot 1

- Linux x64, Node 22.23.5, SQLite temporaire. La suite `node --test tests/*.test.mjs` a donné 141 réussites après l’intégration de la recette de répétition des neuf jeux. La suite inclut la compilation du serveur local, les transitions WebSocket, le redémarrage SQLite, l’archivage et la reconnexion.
- Chromium, données de test. Audio WAV audible, silence et fichier corrompu. Verdicts TV des neuf jeux et mouvement réduit. Cadre TV contrôlé à 1280 × 1024, 1920 × 1080, 3840 × 2160 et 768 × 1024. Roulette STOP, vote, confirmation du Blind test, archivage et export. Répétition Blind test avec 10 et 300 figurants et reconnexion. Choix des neuf jeux vérifié dans Chromium et réponses des figurants vérifiées par WebSocket sur chaque jeu. Recette Tyrolien avec réponse audio lente et illisible, chrono arrêté et remplacement sans pénalité.
- [GitHub Actions, push réussi](https://github.com/tommcol/declic-party/actions/runs/46424407323). Les commits intermédiaires entre la modification du Tyrolien et la mise à jour de ses tests ont déclenché trois exécutions en échec. Le lot complet a ensuite passé la suite. Protection de branche à vérifier séparément.
- [Captures des neuf verdicts TV](https://chatgpt.com/library?file_id=libfile_14c423f7d914819187e6fb487b12bee5&account_id=personal). Captures Chromium, données injectées et recadrage de la planche sur la zone vidéo. Les pochettes ne contiennent pas d’images dans le scénario de test.

## Campagne de charge simulée

Blind test QCM avec clients WebSocket en boucle locale. Le même processus héberge les clients et le serveur. Le CPU cumulé, le pic RSS et le trafic reçu couvrent donc l’ensemble du scénario. Le délai TV est celui de la réception WebSocket par l’observateur. L’essai 300 initial a chevauché quelques tests Chromium. Le second a repris le même scénario de 15 manches après optimisation des réponses. Cinq reconnexions ont été provoquées dans chaque essai à 300.

| Joueurs | Manches | Confirmations | p50 ms | p95 ms | p99 ms | TV max ms | CPU ms | Pic RSS Mio | Trafic reçu Mio | Reconnexions provoquées | Erreurs | Déconnexions inattendues |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 3 | 3 | 9 | 3.6 | 8.6 | 8.6 | 83.2 | 282.6 | 136.4 | 0.1 | 1 | 0 | 0 |
| 10 | 3 | 30 | 5.3 | 8.5 | 8.9 | 77.6 | 199.7 | 123.8 | 0.4 | 1 | 0 | 0 |
| 20 | 3 | 60 | 9.7 | 23.1 | 23.3 | 84.9 | 275.5 | 125.6 | 1.1 | 1 | 0 | 0 |
| 30 | 3 | 90 | 21.8 | 27.5 | 27.6 | 87.7 | 296.6 | 132.8 | 2 | 1 | 0 | 0 |
| 50 | 3 | 150 | 29.9 | 52.8 | 56.5 | 83.7 | 429.2 | 151.6 | 4.6 | 1 | 0 | 0 |
| 100 | 3 | 300 | 72.4 | 92.3 | 92.5 | 93 | 668.6 | 164.3 | 15.4 | 1 | 0 | 0 |
| 200 | 3 | 600 | 248.8 | 262.9 | 263.2 | 265.2 | 1714.5 | 249.1 | 55.7 | 1 | 0 | 0 |
| 300 | 15 | 4500 | 547.8 | 865.3 | 874.1 | 885.4 | 21779.9 | 461.7 | 591.9 | 5 | 0 | 0 |

### Essai 300 après optimisation

| Joueurs | Manches | Confirmations | p50 ms | p95 ms | p99 ms | TV max ms | CPU ms | Pic RSS Mio | Trafic reçu Mio | Reconnexions provoquées | Erreurs | Déconnexions inattendues |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 300 | 15 | 4500 | 231 | 290.7 | 295.6 | 299.2 | 15777.8 | 379.5 | 591.9 | 5 | 0 | 0 |

Les deux cibles de délai sont atteintes sur cet essai simulé. Les 4 500 réponses attendues ont été confirmées, les 15 révélations ont le nombre attendu de réponses et le contrôle d’équité par manche réussit. Les appareils physiques, un Wi-Fi de soirée, les extraits du fournisseur et l’endurance sur plusieurs heures restent à tester.

## Reprise de la répétition après arrêt

Node 22.23.5 sous Linux. La suite compte 141 réussites. Le test WebSocket met le Blind test en pause après deux réponses, ferme puis recrée le serveur sur la même base SQLite, restaure les trois figurants, vérifie les identifiants et les réponses à l’identique, reconnecte un figurant et reprend la manche. Le test des neuf jeux a ensuite réussi à nouveau avec la vérification stricte des jetons de reconnexion. Essai physique Batocera ouvert.

## Votes en répétition

Les 141 tests Node.js 22 ont réussi. Le scénario WebSocket fait jouer les figurants lors de trois manches du Maillon faible puis valide l’élimination après trois bulletins. Au Tyrolien, il obtient un vote d’attaque après quatre premières places, vérifie le seul bulletin de l’équipe bénéficiaire et la montée d’un palier de la cible après fermeture du vote. Un deuxième déclenchement durant le même vote ne rajoute aucun bulletin. Interface du bouton et essai Batocera à vérifier sur écran réel.

## Blind test en écoute progressive

141 tests réussis sous Node 22. Après pause, redémarrage et reprise, un figurant répond correctement au deuxième palier après une erreur au premier. Les points acquis par le premier figurant sont inchangés. Contrôle WebSocket, avec les écrans et l’audio physique encore à vérifier.

## Joker, Bingo et catalogue

La suite de 141 tests Node.js 22 a réussi après ajout du joker double gagné et consommé par un figurant, avec bonus dans le verdict, et du Bingo vérifié sur les 16 tirages avec première ligne détectée et trois grilles remplies. La recette de fin anticipée reste couverte par le test du moteur. Neuf tests ciblés du catalogue et de l’audio ont ensuite réussi après correction des codes HTTP. Essai réel Deezer limité à deux cas : un extrait MP3 disponible (200), et un identifiant inexistant (404). Une panne fournisseur reste simulée (502). Le catalogue local de révision 187253f9c786 contient 5 380 références, dont 5 360 datées, 5 380 avec genre et 469 avec œuvre renseignée sans marqueur d’incertitude. Ces comptages mesurent la couverture des champs, pas l’exactitude des versions.

## Pause sous rafale de réponses

Le test d’intégration du serveur local a réussi sous Node.js 22. Deux clients ont envoyé chacun quatre réponses après confirmation de la pause. Les huit envois ont été refusés. À la reprise, le temps restant et la réponse déjà acquise ont été conservés. Une réponse valide supplémentaire a été acceptée et les deux joueurs ont figuré une seule fois au verdict. Cet essai couvre une rafale de messages, avec la charge Wi-Fi physique restant ouverte.

## Arrêt du Bingo et annulation d’une manche de Blind test

Chromium, régie 1440 × 900, serveur Node local. La première ligne a été détectée par le moteur. Le clic « Terminer sur le premier Bingo » a clôturé au tirage courant et transmis le classement des vainqueurs. L’arrêt général du jeu reste visible dans la régie.

Les 30 tests ciblés du moteur et du serveur ont réussi sous Node.js 22. Une réponse reçue avant annulation est écartée, une demande d’annulation émise par un téléphone est refusée, les scores validés sont conservés et l’archive marque la manche annulée. Un test du moteur vérifie également que le joker est rendu lors de l’annulation et qu’une action tardive visant l’ancienne manche est refusée. Batocera reste à vérifier.

## Annulation étendue à quatre jeux

32 tests ciblés moteur et serveur local réussis sous Node 22. Les tests ajoutés couvrent la conservation de l’historique, la restitution du 50/50 aux Pochettes, Reprises et Cinéma musical ainsi que la conservation de la frise et la restitution de l’indice décennie. Trois tests d’annulation ont également réussi après le contrôle de classement final de la Frise. Essai navigateur de ces nouvelles commandes et Batocera ouverts.

## Relance après incident

32 tests ciblés réussis. Le scénario WebSocket relance un Blind test après une réponse reçue, conserve la référence de l’extrait, refuse une réponse destinée à l’essai précédent et accepte une réponse pour l’essai relancé. Les deux incidents successifs, relance puis annulation, restent dans l’archive. La commande concerne les jeux compatibles sans buzzer, avant révélation.

## Relance validée depuis la régie

Le scénario Chromium passe par les boutons de la régie. Il refuse d’abord la confirmation et conserve les deux réponses déjà reçues. Au second clic confirmé, la manche revient en préparation avec le même index, un nouvel identifiant et aucune réponse. Après nouveau départ, deux nouvelles réponses sont prises en compte et le verdict contient une seule manche. Serveur local Node.js 24 et questions de test sans extrait audio. Essai Batocera distinct.


## Bilan du lot 2 en environnement de test

Révision de départ `217df09`. Suite Node.js 22.23.5, 145 tests réussis. Huit recettes Chromium réussies avec serveur local Node.js 24 : audio, verdicts des neuf jeux, répétition, roulette, Tyrolien avec extrait illisible, arrêt du Bingo à la première ligne, relance du Blind test et recette multi-écrans. La dernière couvre une régie de 1440 × 900, une fenêtre mobile de 390 × 844, une tablette de 768 × 1024 et des formats TV 1080p et 4K. Les tailles sont émulées.

Campagne de charge Blind test sous Node.js 24, serveur et figurants WebSocket dans le même processus, réseau en boucle locale. Les chiffres ci-dessous mesurent les confirmations et la dernière mise à jour des réponses côté TV.

| Figurants | Manches | Confirmations | p50 ms | p95 ms | p99 ms | TV max ms | Erreurs | Déconnexions inattendues |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 3 | 3 | 9 | 2.5 | 3.1 | 3.1 | 78.5 | 0 | 0 |
| 10 | 3 | 30 | 3.6 | 5.7 | 5.8 | 79.2 | 0 | 0 |
| 20 | 3 | 60 | 6.6 | 8.6 | 8.8 | 79.2 | 0 | 0 |
| 30 | 3 | 90 | 22 | 54.1 | 54.3 | 78.9 | 0 | 0 |
| 50 | 3 | 150 | 16.3 | 19.2 | 19.3 | 79 | 0 | 0 |
| 100 | 3 | 300 | 32.8 | 45.9 | 46.1 | 80.2 | 0 | 0 |
| 200 | 3 | 600 | 89.7 | 104 | 104.4 | 105.9 | 0 | 0 |
| 300 | 15 | 4500 | 195 | 233 | 236.6 | 243.5 | 0 | 0 |

À 300 figurants, le test a reçu les 4 500 confirmations attendues et a vérifié le nombre de réponses et de réussites à chaque verdict. Les deux objectifs de délai sont atteints sur la simulation locale.

Essai fournisseur réel sur deux identifiants. Le titre précédemment disponible a dépassé le délai de 10 s et le serveur a renvoyé 502. Un identifiant inexistant a renvoyé 404 en 978 ms. L’essai Chromium du Tyrolien avec extrait de test lent et illisible a confirmé que le chrono attendait, puis qu’un autre extrait pouvait être lancé sans pénalité. La durée réelle de préparation par jeu et une coupure Internet sur Batocera restent à mesurer.

La recette automatisée est documentée. La validation physique du lot 2 reste ouverte : Wi-Fi et endurance sur Batocera, téléphones Android et iOS, TV réelle, mesures par jeu et conditions fournisseur locales. Le [protocole sur matériel](../LABORATOIRE-REPETITION.md#validation-sur-linstallation-batocera) précise les scénarios et les seuils.

Contrôle supplémentaire avec le script enrichi : 300 figurants, 3 manches, 900 confirmations et une entrée de verdict par joueur inscrit à chaque manche. En TV, p50/p95/p99 en ms : départ 48,9/50,6/50,6, réponses 203,7/206,6/206,6, verdict 70,6/79/79. Cette mesure concerne le Blind test en boucle locale.

## Lot 3 — conduite de la manche en régie

Chromium, parcours multi-écrans du Blind test réussi. Après réponse du smartphone, la régie indique de laisser répondre, puis propose la reprise pendant la pause. La TV affiche l’entracte et l’onglet Assistant de la régie propose une annonce sans indice. À la reprise, la régie revient à l’indication de réponse et le parcours va jusqu’au podium et à l’archive. Essai sur matériel réel ouvert.

## Lot 3 — vérifications du 1er décembre 2026

| Recette | Conditions | Résultat |
|---|---|---|
| Non-régression serveur et moteur | Suite complète sous Node.js 22 | 146 tests réussis, 0 échec |
| Consignes de régie | Test unitaire des neuf jeux et du libellé buzzer | Réussi |
| Mise en scène TV | Chromium et états injectés. Entrée et résultat pour neuf univers, décompte, suivi des réponses, dernières secondes, animations de révélation, huit entractes, chute du Tyrolien et Bingo ex æquo | Réussi |
| Cadre TV et mouvement réduit | Chromium en 1280 × 1024, 1920 × 1080, 3840 × 2160 et 768 × 1024. Vérification du centrage, de l’absence de défilement, de la stabilité des coordonnées internes et de la désactivation de l’animation du verdict du Blind test | Réussi |
| Soirée Blind test | Serveur et SQLite sous Node.js 22, régie 1440 × 900, smartphone 390 × 844, TV, contrôle tablette. Réponse, révélation, pause et reprise, assistant, podium, archive | Réussi |

Vérifications Chromium complémentaires sous Node.js 22 réussies. Bingo arrêté à la première ligne depuis la régie avec vainqueurs confirmés, remplacement audio du Tyrolien sans pénalité, et répétition avec dix figurants incluant reconnexion et séparation des soirées.

Restent ouverts la conduite d’une soirée complète par plusieurs profils d’animateurs, le comptage des manipulations et des temps morts, la lisibilité à distance, la recette d’accessibilité avec technologies d’assistance et le parcours connecté smartphone sur les huit autres jeux. Les essais Batocera et appareils physiques sont reportés.

### Recette humaine à reprendre

- Faire jouer une manche de chaque jeu avec un animateur novice puis un animateur habitué. Relever les clics nécessaires entre la sélection du jeu et la première manche, puis entre la dernière réponse et le lancement suivant. Chronométrer séparément l’attente du son et les hésitations à la régie.
- Observer depuis le fond de la pièce le numéro de manche, le chrono, la progression, le verdict et le classement. Vérifier que le cadre TV, la zone de jeu et le suivi de manche gardent leur place au changement de résolution.
- Sur smartphone, vérifier l’attente, l’ouverture des commandes, la confirmation individuelle, le verdict et le retour après rechargement. Comparer les messages lus par le joueur et l’état indiqué en régie.
- Au micro, noter chaque suggestion utilisée, écartée, répétée ou prématurée. Inclure une panne d’extrait, une pause, une égalité et le podium de soirée.

### Parcours smartphone connecté, huit jeux supplémentaires

Suite de non-régression sous Node.js 22 réussie, 146 tests et aucun échec.

Exécuté sous Node.js 22 avec Chromium en 390 × 844 et un serveur local avec SQLite temporaire. Un joueur inscrit depuis le navigateur reste inscrit au changement de jeu. Des figurants complètent la soirée et le banc déclenche les manches via la connexion animateur. Les morceaux et les pochettes sont des données de test.

| Jeux | Contrôles |
|---|---|
| Bingo musical, Frise individuelle | Confirmation après envoi puis rechargement, choix verrouillé, verdict après révélation puis rechargement. Contrôle du résultat et de l’unique essai côté serveur. |
| Pochettes, Cinéma musical, Reprises, Dernier survivant, Maillon faible, Tyrolien | Mêmes contrôles, avec rapprochement des points affichés après rechargement et des points de la manche enregistrés côté serveur. Au Maillon faible, ces points correspondent au capital à risque tandis que le score acquis reste à zéro. |

La recette vérifie aussi l’absence de débordement horizontal après reconnexion, le statut de confirmation dans le DOM et la sélection clavier d’une pochette. Avec le Blind test déjà testé, les neuf jeux ont un parcours smartphone connecté sous Chromium. Veille, perte de Wi-Fi physique, différences Android/iOS, lecteur d’écran et soirée complète restent à valider.

### Visibilité des commandes de régie

Parcours connecté du Blind test sous Chromium et Node.js 22 réussi. À 1440 × 900 et 1280 × 720, les commandes Pause et Révéler ainsi que la consigne de prochaine action sont visibles sans défilement pendant la fenêtre de réponse. Le test vérifie les limites de la fenêtre et du panneau de régie.

### Accessibilité de la régie et du smartphone

Recette Chromium sous Node.js 22, sur une soirée Blind test connectée. L’aperçu « Diffuser à la TV » dispose d’un nom accessible relié au titre, garde le focus lors de six pressions sur Tab et d’un retour avec Maj + Tab, puis rend le focus au bouton d’origine sur Échap. La diffusion vers la TV et l’archive ont été revérifiées. Avant correction, le même scénario échouait sur l’absence de nom accessible.

| Écran contrôlé avec axe-core | Violations de contraste détectées | Éléments à vérifier visuellement |
|---|---:|---:|
| Inscription smartphone | 0 | 4 |
| Confirmation smartphone | 0 | 7 |
| Régie pendant la manche | 0 | 1 |
| Aperçu de diffusion | 0 | 10 |

Le script multi-écrans exécute ces quatre contrôles avec le fichier axe-core fourni via `DECLIC_AXE_PATH`. Aucun essai de restitution avec un lecteur d’écran physique, ni test complet de motricité, n’a été réalisé.

Le repère visuel de focus violet foncé a été vérifié dans la fenêtre. La recette TV des neuf jeux et la recette smartphone connectée des huit jeux hors Blind test ont également réussi.

### Pause et reprise au clavier

Le test connecté du Blind test sous Chromium et Node.js 22 active la pause et la reprise avec Espace. Avant correction, l’activation de Pause faisait perdre le focus. La recette vérifie le transfert sur Reprendre puis sur Pause, et poursuit jusqu’au verdict, au podium et à l’archive. La suite Node.js du chantier précédent avait réussi ses 146 tests.

### Relance de manche au clavier

Le scénario Blind test sous Chromium et Node.js 22 ouvre « Manche et fin de jeu » avec Entrée, sélectionne « Relancer cette manche » avec Tab et l’active avec Espace. Le refus conserve les deux réponses déjà reçues et le focus. Après confirmation, le focus rejoint le bouton de lancement de la nouvelle tentative. Le nouveau départ au clavier aboutit à un seul verdict avec les deux nouvelles réponses. L’ancienne tentative reste tracée comme relancée.

### Maquettes du lot 4

Chromium, 390 × 844. Contrôle du format mobile, des deux issues du mini-défi, de la confirmation du sondage, du téléchargement PNG et de la remise à zéro après rechargement. Aucun débordement horizontal ni erreur JavaScript détectés pendant ces essais.

### Participation après élimination

Les tests du moteur vérifient le Dernier survivant et le Maillon faible. Une bonne réponse après élimination ajoute 50 points personnels avec la configuration de test. Elle reste hors des résultats officiels et le joueur ne peut pas répondre deux fois. Chromium et Node.js 22 ont vérifié le Dernier survivant avec un joueur éliminé, un rechargement après sa réponse et un second rechargement au bilan. Le bilan affiche 50 points après élimination et le serveur conserve son score officiel à zéro.

### Prototype complet du lot 4

Chromium en 390 × 844. Les neuf maquettes ont été vérifiées. Le scénario valide les points hors classement, l’affichage du profil, les deux avis, les quatre suggestions de difficulté, les deux choix de playlist, les indices et la révélation du mystère, le blocage du chant sur extrait limité, le lancement et l’arrêt de la mélodie de démonstration, le téléchargement PNG et la remise à zéro après rechargement. Aucun débordement horizontal ni erreur JavaScript détecté. L’expérience avec des participants et le son sur matériel réel restent à vérifier.

### Vérifications de livraison du 3 décembre 2026

- **Sauvegarde et restauration.** Sous Node.js 22, le test local ferme le serveur et copie sa base. Après suppression de l’archive dans le dossier original de test, une copie de la sauvegarde restitue intégralement l’archive et le code de soirée active. Le dossier original conserve son historique modifié. Le premier lancement de la suite a signalé un double arrêt du serveur dans le nettoyage du test. La recette ciblée corrigée a réussi.
- **Pannes audio.** Chromium a refusé un extrait silencieux et un extrait corrompu. Au Tyrolien, un extrait lent et illisible a laissé le chrono arrêté. Le passage au titre suivant a fonctionné sans point ni pénalité de manche.
- **Annulation au clavier.** Au Blind test, l’annulation de la deuxième manche a préservé le seul résultat officiel et ramené le focus sur le bouton de lancement de la troisième. Le scénario vérifie aussi la relance au clavier.
- **Parcours connecté.** La recette régie, smartphone et TV du Blind test est passée jusqu’à l’archive. La [capture du podium](captures/tv-podium-chromium.jpg) a été obtenue dans Chromium en 1920 × 1080 pendant la diffusion du bilan de partie.
- **Préparation au clavier.** La répétition avec dix figurants a réussi, puis le choix du Tyrolien avec Entrée a bien ouvert l’étape suivante. Le parcours de préparation complet reste à vérifier.
- **Contrastes.** Le contrôle axe-core a été rejoué sur l’inscription, la confirmation smartphone, la régie et l’aperçu de diffusion, sans violation détectée. Quelques éléments restent à mesurer manuellement.
- **Non-régression.** La suite complète corrigée a réussi sous Node.js 22. 146 tests, aucun échec.

### Préparation du jeu au clavier

Dans Chromium sous Node.js 22, la recette du laboratoire sélectionne le Tyrolien avec Entrée, atteint les boutons de navigation avec Tab, saisit une recherche de playlist, ajoute un résultat avec Espace et ouvre l’étape Participants. Elle vérifie que le focus rejoint le titre de chaque nouvelle étape. Avant correction, le focus se perdait dès le passage du choix du jeu à ses règles. Le scénario s’arrête à la préparation des participants.

### Contrastes des commandes de manche

Les feuilles de style de `show-experience` ont été chargées dans Chromium sur une page reproduisant les classes des commandes principales. La mesure utilise les couleurs calculées par le navigateur au repos et avec le focus clavier. Le bouton principal utilise le point le plus sombre de son dégradé pour le calcul.

| Commandes | Rapport texte / fond |
|---|---:|
| Lancer la manche, Reprendre, Révéler | 8,83:1 minimum |
| Mettre en pause, Passer l’extrait, Annuler cette manche | 14,50:1 |
| Manche et fin de jeu | 13,11:1 |

Le contour clavier mesuré est de 3 px, décalé de 3 px. Son contraste atteint au moins 8,89:1 sur le fond bleu de cette maquette. La mesure concerne ces commandes actives et les couleurs de fond de la maquette. Le contrôle visuel des autres composants, des états superposés et de la restitution par lecteur d’écran reste ouvert.

### Contrastes des messages de manche sur smartphone

Mesures sous Chromium à 320 × 680 sur une maquette qui reprend les règles CSS du bandeau de manche et du message d’envoi. Les messages d’état combinent texte et couleur.

| Texte contrôlé | Rapport texte / fond |
|---|---:|
| Blind test | 13,64:1 |
| Manche 1 / 10 | 9,81:1 |
| Départ imminent | 9,17:1 |
| Réponses ouvertes | 11,90:1 |
| Réponses closes | 9,40:1 |
| Envoi de votre réponse… | 10,50:1 |

Cette mesure couvre le bandeau commun et l’état d’envoi. La confirmation finale dans les interfaces propres à chaque jeu, les textes superposés à des images et l’annonce des mises à jour par un lecteur d’écran restent à contrôler.

### Confirmation de réponse et lecture d’écran sur smartphone

La recette de reconnexion vérifie sur les huit jeux actifs que Chromium reconnaît la confirmation comme un élément de rôle `status` avant et après rechargement. Le serveur confirme un seul essai, le choix reste verrouillé pendant la manche et le verdict se retrouve après un second rechargement. [Journal Chromium](https://github.com/tommcol/declic-party/actions/runs/48830010373/job/150141542561).

Le bandeau de manche affiche les phases en texte. Il n’a pas de zone d’annonce persistante. L’écran de jeu est remplacé au changement d’état, ce qui empêche de conclure à partir du rôle seul que les messages sont prononcés. Préparer une annonce persistante et unique par changement significatif, sans annoncer chaque seconde du chrono. Vérifier la restitution avec un lecteur d’écran lors d’une recette dédiée.

Une zone d’annonce persistante complète désormais le bandeau joueur. Elle annonce les réponses ouvertes, enregistrées ou closes selon l’état de la manche. Le test Chromium vérifie l’ouverture, la réception et la conservation du même élément lors de la mise à jour sur les huit jeux actifs. La restitution vocale avec un lecteur d’écran reste à vérifier. [Scénario smartphone](https://github.com/tommcol/declic-party/actions/runs/48877177953/job/150308880528).

Le scénario smartphone vérifie aussi « Réponses closes » après le passage au verdict sur les huit jeux actifs. Au Bingo, l’annonce conserve son état lors du passage de l’identifiant du tirage à celui du morceau. [Validation dans Chromium](https://github.com/tommcol/declic-party/actions/runs/48944012602/job/150536208064).

La [campagne complète sur show-experience](https://github.com/tommcol/declic-party/actions/runs/48944494458) a réussi après le correctif des annonces au Bingo. Elle couvre 278 tests Node, la compilation du serveur local et les scénarios Chromium.

Pour la recette vocale, faire un essai du Bingo avec TalkBack ou VoiceOver. Attendre « Réponses ouvertes », répondre et écouter « Réponse enregistrée », puis afficher le verdict et écouter « Réponses closes ». Refaire une manche en laissant le chrono expirer. Relever les messages manquants, répétés ou annoncés dans le désordre. La recette vocale est reportée avec les essais matériels.

### Contraste des verdicts TV sur décor clair

Calcul sur les couleurs de `show-experience`, avec un fond blanc derrière les bandeaux pour simuler un décor très clair. Au Blind test, la zone de fondu pouvait atteindre la zone de texte. Après correction, le fondu occupe 3 % de chaque bord, soit 32,4 px au maximum sur un bandeau de 1 080 px. Le retrait horizontal du texte est de 52 px. La légende dorée sur la partie sombre du bandeau donne un rapport de 8,53:1. Le texte secondaire du verdict Tyrolien donne 10,37:1 sur son fond sombre semi-transparent. Ces rapports sont calculés d’après le CSS. Ils ne mesurent ni les photogrammes rendus ni la lisibilité à distance.

La Frise musicale et le Maillon faible disposent d’un fond sombre derrière le titre et l’artiste du verdict. Sur un décor blanc simulé, le contraste calculé est de 14,85:1 pour le titre de la Frise, 11,94:1 pour son artiste et 9,12:1 pour l’artiste du Maillon faible. Les tests Chromium des plateaux TV ont réussi pour la [Frise](https://github.com/tommcol/declic-party/actions/runs/49153035523) et le [Maillon faible](https://github.com/tommcol/declic-party/actions/runs/49218350144). La lisibilité à distance reste à vérifier sur la TV de soirée.

Le Bingo musical, les Reprises, La bonne pochette et Dernier survivant ont reçu un fond sombre sous leurs principaux textes de verdict. Le seuil de 4,5:1 sur fond blanc simulé est vérifié sous Chromium pour les textes ciblés de ces quatre jeux, de la Frise, du Maillon faible et du Tyrolien. Le bandeau du Blind test est documenté par le calcul CSS séparé ci-dessus. [Scénario TV réussi](https://github.com/tommcol/declic-party/actions/runs/49219485848/job/151417572987). Le bloc de lisibilité logicielle de ces verdicts est clos. L’appréciation à distance sur le téléviseur de soirée reste reportée avec les essais matériels.

### Console Windows — 26 décembre 2026

Base `9da569b59edbb55235bfb1a7516244a2d4bb91f2` + modifications de la console. Sous Linux Node 24.24.0, neuf tests ciblés réussis (serveur réel sur données temporaires, arrêt propre et relance, refus origine tierce et sans jeton, sauvegarde/restauration de deux dossiers, rejet d’une autre révision, conservation de l’ancienne copie, mise à jour et retour arrière Git simulés). `npm ci --omit=dev` et `npm run audit:local` réussis, zéro vulnérabilité signalée. Le workflow Windows exécute ces tests et compile l’installateur ; la recette utilisateur Windows et les tests physiques Batocera restent ouverts.

Contrôle général Linux : `npm run check` réussi (234 fichiers, compilation/chargement, 405 tests réussis sur 405). Le contrôle supplémentaire d’arrêt supervisé, ajouté après le lancement de cette campagne, passe dans la recette ciblée finale de neuf tests. Aucun résultat de compilation EXE ni de test matériel Windows n’est annoncé avant retour du workflow.

- 26 décembre 2026 — **Installateur Windows compilé avec succès** : révision `5a9dc9fe6c969e5137cbfa315358e45e3a31207a`. Neuf tests ciblés réussis sous Windows Node 22.24.0, syntaxe Windows PowerShell et compilation Inno Setup réussies après correction de l’apostrophe et de l’encodage. [Téléchargement de l’artefact](https://github.com/tommcol/declic-party/actions/runs/52003242373/artifacts/17933093546). Prochaine action : installer sur le PC de Thomas et vérifier en conditions réelles. L’installation Batocera n’a pas été modifiée.

## 29 décembre 2026 — Laboratoire Tyrolien sur fc24c86 avec modifications locales

35 tests Tyrolien réussis, contrôle général 437/437, compilation locale et audit npm sans vulnérabilité signalée. Chromium sur serveur local temporaire, navigation depuis l’accueil, sept scènes, plein écran, pause, relecture et retour. Pas de débordement horizontal en 1280×720, 1920×1080, 390×844 et 844×390. Pas de requête réseau pendant la navigation entre scènes après chargement. Matériel réel et volume sonore non évalués.

## 29 décembre 2026 — Son et laboratoire V2

Contrôle général 437/437 sur base 59c55fa modifiée, audit local sans vulnérabilité signalée. Puis trois nouveaux tests et contrôle ciblé 43/43 après correction de la vitesse de lecture du profil cinéma. Chromium, tests browser-audio et browser-tyrolien-audio réussis. Vérification des quatre plans du Laboratoire et export de 39 secondes, pic audio du MP4 à −2,3 dBFS. Écoute sur matériel de soirée à confirmer.

## 29 décembre 2026 — Huit plateaux, base 92b236a modifiée

Contrôle général 442 tests sur 442, 250 fichiers vérifiés, compilation et chargement réussis, aucune vulnérabilité signalée par npm audit. Chromium sur serveur local temporaire, navigation dans les huit démos, vérification des cinq distributions du Tyrolien, galerie et retour. Largeurs de 390, 820 et 1280 pixels sans débordement horizontal. Second passage à 390 pixels avec mouvement réduit, lecture par chapitre, pause, son, plein écran et retour, aucune requête API de partie ni WebSocket. Montage de présentation H.264/AAC de 72 secondes décodé intégralement, distinct des durées des démos. Aucun test sur TV physique ou sur Batocera.

## 29 décembre 2026 — Plateaux Grand Soir en partie

- Chromium, données simulées, base c40d636. Entrées et résultats des huit jeux, neuf verdicts avec le Cinéma archivé, quatre formats et mouvement réduit. Le test prélève le calque de révélation avant les mesures de contraste pour éviter de manquer sa disparition. Le passage des règles à la présentation relance bien l’ouverture. Contrôle visuel à 1280 × 720, six personnages à distance du QR code, six équipes au départ et vainqueur violet.
- Après intégration de fa5e3d6, Chromium valide les gros plans de montée et de chute en qualité Spectaculaire, le décodage des sept ouvertures, leur interruption et les 36 jingles. Aucun test matériel sur téléviseur, Batocera ou sonorisation de salle.
- Node 24, base fa5e3d6, npm run check réussi avec 450 tests sur 450. Audit local sans vulnérabilité signalée.
