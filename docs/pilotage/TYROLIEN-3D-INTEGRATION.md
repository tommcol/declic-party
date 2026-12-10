# Tyrolien — proposition de plan rapproché 3D

**Statut** — proposition à valider. Le jeu utilise actuellement le plateau alpin illustré avec des personnages animés en 2,5D. [Capture du verdict TV](captures/tv-tyrolien-verdict-integre.jpg). Le prototype Three.js se lance depuis **Paramètres et outils → Tyrolien · Essai 3D Three.js**. Il dispose de sa propre simulation. [Documentation du prototype](../tyrolien-laboratoire-3d.md).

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

Sur le commit `9b3a878`, les 23 tests ciblés du jeu, de la mise en scène Tyrolien et des mouvements du prototype passent. Ces tests portent sur l’existant. Le plan proposé reste à développer après accord et fera l’objet d’un essai visuel et de mesures dédiées.
