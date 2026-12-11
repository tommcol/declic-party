# Tyrolien — retour au plateau illustré

**Version actuelle** — en partie, les trois qualités TV utilisent le plateau alpin et les personnages illustrés en 2,5D, y compris pendant les montées et les chutes. Le retour a été demandé par le créateur. Pour les autres jeux, privilégier la 2,5D lorsque sa lisibilité, son rendu ou sa fluidité sont meilleurs. Le prototype Three.js reste accessible depuis **Paramètres et outils → Tyrolien · Essai 3D Three.js**.

## Essai précédent du gros plan 3D

Les séquences et captures ci-dessous documentent l’ancien essai. [Capture du plateau illustré](captures/tv-tyrolien-verdict-integre.jpg). [Documentation du prototype](../tyrolien-laboratoire-3d.md).

## Séquence proposée

| Moment | Ce que voit le public |
| --- | --- |
| Avant le mouvement | Le plan large montre toutes les équipes et leurs positions sur le plateau alpin. |
| Montée | Sur le niveau Spectaculaire, la caméra se rapproche brièvement de l’équipe concernée. Le personnage gravit les marches depuis son palier précédent. |
| Chute | Le plan rapproché suit la perte d’équilibre et le départ de la chute. |
| Retour au plan large | La TV retrouve le plateau existant à l’instant prévu par la régie. Les positions correspondent à l’état officiel du jeu. |

Le premier essai couvre la montée et la chute. La 3D se charge à l’avance et reçoit l’événement de jeu, les paliers et son heure de départ. Le rendu 2,5D reste disponible pendant la séquence. Il prend le relais au temps courant si la 3D est indisponible, si le GPU décroche ou si le mouvement réduit est activé.

## Conditions d’intégration

- Comparer la montée et la chute en 2,5D et en 3D sur le même événement. Vérifier la lisibilité à distance, la cohérence avec le décor et l’impression de poids du personnage.
- Vérifier le palier de départ et celui d’arrivée, les changements rapides, les répétitions d’état réseau, la reconnexion en cours de séquence et la perte du contexte WebGL.
- Mesurer la fluidité et la mémoire sur plusieurs séquences consécutives, puis vérifier le rendu de secours en navigateur.
- Soumettre le comparatif au créateur pour validation avant d’étendre le plan rapproché aux attaques ou à la cérémonie.

## Vérification de l’existant

Sur le commit `9b3a878`, les 23 tests ciblés du jeu, de la mise en scène Tyrolien et des mouvements du prototype passent. Ces tests portent sur l’existant. Le contrôle ajouté vérifie la fenêtre déterminée par l’heure du serveur et les paliers de départ pour la montée et la chute.

## Validation du plan intégré

Le test TV Chromium exerce la réception du verdict en cours de mouvement, la conservation de la scène lors d’une mise à jour réseau, le retrait du plan lors d’une perte WebGL, puis la chute et le mouvement réduit. Le workflow GitHub dépose ses captures dans l’artefact `grand-soir-tv-visuals`. Le test dédié passe en Chromium avec SwiftShader. La suite Node compte 275 tests réussis, dont 24 ciblés sur le jeu, la mise en scène, les mouvements et l’horodatage du verdict. Les mesures sur le téléviseur et l’appréciation de la lisibilité à distance dépendent de la répétition physique.

[Montée 3D](captures/tyrolien-montee-3d.webp) · [Chute 3D](captures/tyrolien-chute-3d.webp) · [Rendu de secours](captures/tyrolien-secours-2d.webp)

