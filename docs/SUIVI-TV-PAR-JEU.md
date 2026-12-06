# Suivi TV des neuf jeux

Les révélations du Grand Soir donnent le résultat d’une manche. Ce lot travaille le temps pendant lequel le public attend ce résultat.

| Jeu | Observation pendant la manche | Adaptation TV |
| --- | --- | --- |
| Blind test | Le disque tournait avec un compteur textuel. | Une rampe segmentée suit les réponses reçues. Le bandeau indique l’ouverture, les cinq dernières secondes et la clôture. Le buzzer conserve l’annonce de la prise de main. |
| Bingo musical | Le public découvrait surtout les cartons au moment du Bingo. | Les témoins matérialisent l’avancement des tirages. Le bandeau indique combien de cartons sont à une case de leur première combinaison. |
| Frise musicale | Les cartes restaient visibles et le compteur parlait de réponses. | Le bandeau reprend les années déjà visibles sur la frise et compte les placements. Le mode individuel garde le libellé correspondant. |
| Les reprises | Le côté diffusé était annoncé par un libellé. | Les deux versions ont chacune leur platine. Celle de l’extrait diffusé tourne pendant l’ouverture et la seconde porte la mention « À identifier ». |
| Cinéma musical | Le titre de la question occupait un bloc similaire aux autres jeux. | La question prend place dans un écran de projection bordé de pellicule avec suivi de la participation. |
| La bonne pochette | Les quatre visuels étaient présents avec un compteur. | Le bandeau rappelle les repères A à D et matérialise l’avancement. La révélation conserve la mise en avant de la pochette gagnante et le détail des votes. |
| Dernier survivant | Les vies figuraient dans la liste des participants. | Le public voit aussi le nombre réel de joueurs qui risquent l’élimination à la prochaine erreur, ou l’effectif encore en lice. |
| Maillon faible | La situation des points était surtout visible sur les téléphones. | La TV distingue les points à risque et les points sécurisés pendant la manche. Une chaîne sert de repère visuel au centre du plateau. |
| Le Tyrolien | La position était visible sur la carte, avec peu de suivi des réponses avant le verdict. | Le grimpeur au palier critique est cerclé et le public voit combien d’équipes sont au bord du précipice. Le serveur transmet à la TV le total de réponses reçu. |

Les éléments affichés sont synchronisés avec le serveur ou l’état local en USB. Le bandeau conserve ses éléments pour animer la jauge lors des mises à jour. Les agrégats du Bingo et du Maillon faible décrivent la manche en cours et la participation. Les solutions restent réservées à la révélation.

## Références open source

- [Trash Panda Royale, dans PixiJS Open Games](https://github.com/pixijs/open-games/tree/main/trash-panda-royale), code sous licence MIT. Référence pour garder un affichage de jeu stable pendant que le serveur actualise les données, avec une mise à l’échelle pensée pour chaque écran.
- [Kenney Boardgame Pack](https://opengameart.org/content/boardgame-pack), CC0. Référence pour les repères de cartes et les pièces de plateau. Déclic Party conserve ses illustrations et ses pochettes.
- [MDN, Web Animations](https://developer.mozilla.org/en-US/docs/Web/API/Element/animate) et [Phaser TweenChain](https://docs.phaser.io/api-documentation/class/tweens-tweenchain). L’enchaînement du verdict reste piloté par les résultats de jeu, et la jauge utilise une transition courte. Aucun moteur de rendu supplémentaire n’est requis.

## Vérification

Chromium vérifie les neuf états d’ouverture et les neuf verdicts, l’alignement du bandeau au-dessus du plateau en 16:9 et le mouvement réduit. Les états injectés couvrent les cas visuels isolément. Le test serveur vérifie que la TV reçoit le nombre de réponses du Tyrolien et que ce message ne contient aucune réponse personnelle. La lisibilité du rendu et la fluidité sur le matériel Batocera restent à vérifier pendant une soirée.

## Décors animés du plateau

Les neuf jeux du sélecteur TV ont un fond animé dédié. Le Grand Studio
fait converger ses poursuites et allume sa rampe selon les réponses reçues.
Studio 54 anime sa piste et les reflets de la boule à facettes. Le
Chronoscope déplace des plans de profondeur. Battle Stage oppose deux
platines et fait basculer leur séparation. Ciné Palace ouvre ses rideaux
et fait défiler la pellicule. Vinyl Factory anime les sillons, le bras et
les panneaux de pochettes. L’arène resserre ses anneaux. Réaction anime
les maillons et les braises. Le Tyrolien fait dériver le brouillard et la neige.

Le décor s’ouvre sur le même cadre fixe que l’écran TV. L’intensité varie
avec le compte à rebours de fin et la révélation à partir de l’état public
du jeu. Le rendu consiste en une couche Canvas 2D à demi-résolution,
limitée à environ 30 images par seconde et dessinée derrière les informations
de jeu. La régie et les règles gardent leur fonctionnement. Les effets
respectent la désactivation des animations de la soirée et le mouvement
réduit du système.

Le test Chromium exerce les neuf intros, vérifie que chaque fond évolue
entre deux images, et couvre les révélations, le mouvement réduit et le 16:9.

## Rythme des révélations

Studio 54 trace les combinaisons confirmées avant d’annoncer les gagnants.
Le Chronoscope ouvre l’espace entre les cartes déjà présentes avant de poser
le titre révélé. Le Grand Studio détache l’annonce de la réponse des
distinctions. Le Ciné Palace ouvre l’image avant le crédit de l’œuvre.
Battle Stage cadre la version diffusée avant de dévoiler la réponse et
Vinyl Factory pivote la pochette correcte avant d’afficher les votes.
L’arène distingue la perte d’une vie et l’élimination. Réaction verrouille
visuellement les points sécurisés. Le Tyrolien souligne l’équipe touchée
lors d’une attaque. La mise en scène utilise les résultats existants et
laisse tourner les échéances de la régie.

## Duel, chaîne de points et doubles platines

Sur la TV, le Dernier survivant encadre les deux joueurs encore en course
dans un duel et affiche une lampe par vie. Le Maillon faible distingue
visuellement les points à risque et les points sécurisés pendant la manche,
puis anime le verrou pour les points effectivement mis à l’abri. Les Reprises
gardent deux platines visibles pendant l’écoute et le verdict. Le bras
de lecture et l’éclairage signalent la version diffusée.

## Grille, frise et présentoir

Studio 54 encadre les cartons de Bingo confirmés dans des pupitres.
Le dernier carré et le tracé de la combinaison s’allument avant l’annonce.
Sur la Frise, chaque carte TV sépare son année, son titre et son artiste.
Le nouveau titre garde son repère visuel après l’insertion. Dans Vinyl
Factory, un disque illustratif coulisse hors de la pochette correcte quand
elle possède un visuel. Les quatre choix et les compteurs restent visibles.

## Grand Studio, Ciné Palace et montagne

Le Grand Studio matérialise les réponses reçues sur la rampe de la platine
TV. Le Ciné Palace garde la question dans son écran de projection, puis
présente la réponse et les crédits sur le même cadre. Le Tyrolien trace
l’attaque entre l’équipe bénéficiaire et le palier de départ de la cible.
Le déplacement du grimpeur reprend le résultat transmis par le jeu.
