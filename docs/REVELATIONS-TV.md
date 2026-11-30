# Révélations TV · Le Grand Soir

| Jeu | Séquence à l’écran |
| --- | --- |
| Blind test | Le titre s’installe, puis l’artiste et les distinctions de la manche viennent au premier plan. |
| Bingo musical | La case décisive se coche, les cases de la combinaison s’illuminent et l’annonce arrive ensuite. Deux grilles peuvent être présentées simultanément, avec les noms des autres joueurs concernés dans l’annonce. Les coordonnées viennent du carton réel. |
| Frise musicale | La carte descend vers sa position réelle sur la frise collective. L’explication de placement suit. |
| Les reprises | La version entendue et la version à retrouver arrivent de côtés opposés et restent lisibles ensemble. |
| Cinéma musical | Le titre de l’œuvre s’ouvre comme un écran de projection, suivi des informations sur le morceau. |
| La bonne pochette | La pochette gagnante avance, les autres s’estompent pendant le mouvement, puis les votes apparaissent. |
| Dernier survivant | Les vies perdues, les boucliers et les éliminations ont leur propre réaction. Les joueurs éliminés restent lisibles dans le verdict de manche. |
| Maillon faible | Les points réellement sécurisés arrivent dans leur compteur. Une élimination validée est annoncée séparément, après le vote. |
| Le Tyrolien | Le grimpeur de l’équipe désignée avance en plusieurs prises, avec un léger recul avant le palier. Une chute suit sa propre trajectoire. |

Les effets s’appuient sur les résultats reçus du jeu dans le cadre TV 1920 × 1080. La préférence de mouvement réduit donne directement accès au verdict. Les séquences sont jouées dans le navigateur par la Web Animations API et CSS, avec les graphismes du Grand Soir. Les références étudiées sont les enchaînements d’animation de [Phaser](https://docs.phaser.io/api-documentation/class/tweens-tweenchain) et le rythme des retours visuels de [Kuzushi](https://github.com/pixijs/open-games/tree/main/kuzushi).

Vérification automatisée. Les 137 tests Node.js et le contrôle Chromium des neuf scènes, des deux grilles Bingo ex æquo et du mouvement réduit ont réussi. Le contrôle des neuf scènes envoie des états de jeu de test à l’écran TV. L’appréciation visuelle à distance et la fluidité sur le téléviseur de soirée restent à vérifier.
