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
