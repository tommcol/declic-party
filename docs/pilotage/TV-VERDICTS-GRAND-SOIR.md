# Grand Soir — dernières secondes et verdicts TV

Le lot utilise le moteur TV existant. Les dernières secondes sont pilotées par l’heure de fin de manche, et le navigateur reprend au temps écoulé s’il reçoit l’état tardivement. Une fermeture déjà terminée ne redémarre pas à la reconnexion. La couche d’effets respecte le mouvement réduit et les trois niveaux de qualité.

| Jeu | Mise en scène |
|---|---|
| Blind test | Les faisceaux convergent. Le titre et l’artiste partagent un bandeau de plateau, puis les votes apparaissent avec leurs barres de répartition. |
| Bingo musical | Les dalles disco s’allument du centre vers les bords. La scène conserve le tracé de chaque ligne ou colonne confirmée et l’annonce du palier. |
| Frise musicale | Les aiguilles se resserrent sur le verdict. La frise accueille le titre et affiche le nombre de votes par emplacement proposé, avec la justesse selon la même règle que le moteur, y compris les égalités d’année. |
| La bonne pochette | Le bras de platine clôture l’écoute. La pochette gagnante possède une tranche en perspective et avance avant de retrouver sa position de lecture. Le disque sort de la pochette. |
| Les reprises | Les deux côtés du plateau réagissent séparément, puis la version diffusée et la réponse entrent successivement. La seconde platine s’anime sur le verdict. |
| Maillon faible | Les maillons se tendent. Les points effectivement sécurisés déclenchent la fermeture mécanique. Après un vote, seul le verdict d’élimination entre en scène. |
| Dernier survivant | Les spots se resserrent et les rampes progressent. La perte d’une vie et l’élimination gardent des réactions distinctes. |
| Le Tyrolien | Les repères du chemin s’illuminent. Une montée commence avec le décalage du personnage sur son ancien palier et conserve l’arrivée exacte au nouveau. Le cadrage alpin existant rattrape le temps serveur et la légende de gros plan libère le QCM en bas de l’écran. |

[Captures des huit verdicts](captures/tv-verdicts-huit-jeux.webp). Planche composée à partir de captures Chromium en qualité légère, sur parties simulées, avec les marges de la fenêtre retirées. Les pochettes du scénario sont des images de test.

## Vérification

- Serveur local compilé par le scénario Chromium. Huit univers vérifiés pour leur dessin de fermeture, les entrées, la lisibilité des éléments de verdict, l’affichage fixe sur quatre résolutions et le mouvement réduit.
- Les deux emplacements de la frise sont vérifiés via un état simulé, avec un vote correct et un vote incorrect. Le scénario vérifie aussi le tracé de deux cartes Bingo ex æquo et l’arrivée du personnage alpin.
- Pour refaire les captures avec Playwright installé, lancer `DECLIC_TV_CAPTURES=/tmp/declic-tv-captures node tests/browser-tv-verdicts.mjs`. Ajouter `DECLIC_CHROMIUM_PATH` si Chromium est installé hors de Playwright.
- Mesures sur GPU physique, son de la TV, charge de 300 joueurs et validation en soirée restent ouverts. La planche atteste le rendu avec des données simulées, dans le cadre de la matrice des 72 contrôles.

Les animations de ce lot sont pilotées par les événements de la partie. Les décors existants restent la référence. La géométrie de la pochette s’appuie sur la perspective du navigateur. Les travaux de refonte des cérémonies, de la régie et d’intégration de la banque sonore restent à faire.

## Captures pendant les manches

- [Huit jeux, réponses ouvertes](captures/tv-manches-huit-jeux.webp)
- [Grand Studio, du décompte au podium](captures/tv-grand-studio-phases.webp)

Captures obtenues dans Chromium sur la TV de l’application, avec états simulés et qualité légère. Le navigateur a affiché le plateau dans une fenêtre de 1280 × 1024. Les bandes noires ont été retirées des planches en recadrant les captures au format 1280 × 720, puis les légendes ont été ajoutées hors du plateau. Les images du Grand Studio proviennent de cinq états de recette distincts.

Le scénario a aussi vérifié le cadre fixe à quatre résolutions, les verdicts et le mouvement réduit. Ces captures documentent les états visibles. Les performances GPU sur téléviseur et l’écoute physique restent à vérifier.

```sh
DECLIC_TV_CAPTURES=/tmp/declic-tv-captures node tests/browser-tv-verdicts.mjs
```

## Continuité du rendu graphique

Le scénario `tests/browser-show-cinema.mjs`, exécuté dans Chromium avec WebGL logiciel (SwiftShader), contrôle dix rendus distincts et les neuf ouvertures TV prises en charge. La TV de test passe ensuite de Standard à Spectaculaire sur l’ouverture du Tyrolien. Une perte de contexte déclenchée par `WEBGL_lose_context` affiche le décor statique et masque le canevas WebGL. Lorsque Chromium restaure le contexte, le décor animé reprend et le contenu du plateau reste identique. Le passage au niveau Léger est aussi vérifié séparément.

Le prototype Three.js du Tyrolien conserve le tableau des paliers pendant une perte WebGL. Chromium vérifie la suspension et la reprise d’une montée en cours, puis une seconde perte au palier atteint sans redémarrage du mouvement. La recette TV, distincte du prototype, vérifie qu’une actualisation conserve la même animation de chute et qu’un ancien état d’attaque est affiché sans rejouer la montée. Les performances GPU sur appareil physique restent à mesurer.

## Accueil et inscription

L’accueil TV affiche un QR code de 326 pixels dans le cadre de référence de 1920 × 1080. Le code de la soirée reste lisible à côté. Le QR code est aussi un lien accessible au clavier qui ouvre le formulaire d’inscription dans un nouvel onglet.

Le scénario Chromium exerce l’accueil avec huit inscrits. Il contrôle la place du QR code, la séparation des portraits et du panneau d’inscription dans quatre fenêtres, puis l’ouverture du formulaire pour le bon code de soirée. Le scan avec un téléphone à distance reste à essayer.

[Capture de l’accueil TV avec huit inscrits](captures/tv-accueil-qr.webp). Le QR de la capture Chromium a également été décodé avec jsQR. Il contient l’adresse locale et le code de soirée attendus.

## Ouvertures des huit jeux

Les ouvertures TV durent 2,4 secondes. Chaque jeu introduit un élément de sa mécanique en périphérie du titre, dans le décor déjà utilisé par le plateau.

| Jeu | Séquence |
|---|---|
| Blind test | Les projecteurs s’ouvrent et deux groupes de vumètres prennent le rythme. |
| Bingo musical | Les cases de deux cartons se posent puis une ligne s’allume et se complète. |
| Frise musicale | Deux axes se déploient et leurs repères se placent successivement. |
| La bonne pochette | Les disques sortent latéralement de leurs pochettes. |
| Les reprises | Deux platines convergent, avec bras de lecture et niveaux distincts. |
| Maillon faible | Les maillons descendent en cascade et s’emboîtent. |
| Dernier survivant | Les bords de l’arène se resserrent autour des voyants de vie. Un voyant s’éteint. |
| Tyrolien | La lumière monte le long des six paliers. |

Le scénario navigateur vérifie le déclenchement dans la TV et compare deux images de chaque animation. Les animations restent hors du chemin des commandes de jeu et respectent le mouvement réduit.

[Planche des huit ouvertures](captures/tv-ouvertures-huit-jeux.webp), obtenue dans Chromium pendant le mouvement en qualité légère. Le test vérifie huit rendus différents, ainsi que l’évolution de chaque séquence entre deux instants.

## Révélations propres aux huit jeux

Le moteur TV déclenche un habillage différent à l’apparition des verdicts. Les effets se jouent autour de la réponse, du classement ou de l’animation alpine déjà affichée.

| Jeu | Signal visuel |
|---|---|
| Blind test | Les poursuites convergent vers des vumètres dans les ailes. |
| Bingo musical | Une ligne de quatre cases s’allume par étapes autour du verdict. |
| Frise musicale | Un repère descend sur un axe jalonné. |
| La bonne pochette | Deux disques glissent hors de leur pochette. |
| Les reprises | Les deux bras de platine se posent successivement. |
| Maillon faible | Un cadre se ferme autour des maillons. |
| Dernier survivant | Un voyant s’éteint sous les projecteurs de l’arène. |
| Tyrolien | La lumière remonte les marches pendant le verdict de montée. |

Chromium vérifie le déclenchement dans la TV et deux instants de chacune des huit compositions. La chute et l’attaque du Tyrolien conservent leurs effets propres.

[Planche des révélations des huit jeux](captures/tv-revelations-huit-jeux.webp), obtenue dans Chromium en qualité légère. Le scénario capture le verdict visible et prend des échantillons distincts de l’animation pour contrôler sa progression.

## Chronoscope collectif · Verdict intégré

Le titre et l’artiste arrivent en premier. La carte et l’année s’insèrent sur l’axe, suivies des votes. L’écran cadre la carte révélée et ses voisines immédiates. Les barres expriment une part de l’ensemble des votes et chaque position indique son intervalle et sa justesse selon la règle du jeu. Lorsque plus de quatre positions recueillent des votes, les moins votées sont regroupées dans un total. Le récapitulatif de la manche et le crédit de l’enregistrement restent visibles.

[Capture dans la TV de l’application](captures/tv-chronoscope-verdict-integre.jpg). Scénario de test collectif avec données fictives. Le cas dense vérifie une frise de onze titres, six positions votées et l’affichage immédiat en mouvement réduit. Le verdict individuel conserve sa présentation propre.

## Vinyl Factory et Battle Stage · Verdicts intégrés

Vinyl Factory agrandit la pochette gagnante et son disque. Les trois autres pochettes apparaissent ensuite avec leurs lettres, puis viennent les quatre résultats de vote. La lettre de la bonne réponse reste visible sous le disque. [Capture Vinyl Factory](captures/tv-vinyl-factory-verdict-integre.jpg)

Battle Stage place la version diffusée à gauche et la réponse attendue à droite, avec des légendes qui identifient l’original et la reprise. La version diffusée entre avant la réponse attendue, suivie de la répartition des votes. [Capture Battle Stage](captures/tv-battle-stage-verdict-integre.jpg)

Les captures sont issues du scénario Chromium sur des données et des pochettes de test. La recette vérifie la taille relative des pochettes, les quatre résultats, le placement des deux versions et l’ordre de leurs animations.

## Grand Studio et Studio 54 · Verdicts intégrés

Au Blind test, le titre et l’artiste apparaissent dans un même bandeau. Les propositions et leurs votes suivent, puis les distinctions et les points. [Capture Grand Studio](captures/tv-grand-studio-verdict-integre.jpg)

Au Bingo musical, le titre du tirage et les cartons occupent le centre du plateau. Les cases s’éclairent et le tracé du Bingo conduit à l’annonce du palier, puis au récapitulatif. Les chemins de deux cartons ex æquo restent visibles et les noms sont affichés ensemble. [Capture Studio 54](captures/tv-studio-54-verdict-integre.jpg)

Les captures proviennent de l’écran TV de l’application dans Chromium avec des données synthétiques. Le test vérifie l’ordre de la révélation du Blind test et que les statistiques du Bingo arrivent après le palier.

## Maillon faible, Dernier survivant et Tyrolien · Verdicts intégrés

- [Maillon faible](captures/tv-maillon-faible-verdict-integre.jpg). Le capital sécurisé ouvre le verdict, suivi par le titre puis les votes. Le verdict de vote occupe le plateau pendant le dépouillement et l’élimination.
- [Dernier survivant](captures/tv-dernier-survivant-verdict-integre.jpg). Les éliminations et les vies perdues ont chacune leur compteur. Les joueurs concernés passent en tête de la liste TV, puis les votes apparaissent.
- [Tyrolien](captures/tv-tyrolien-verdict-integre.jpg). La légende du gros plan laisse place au bilan de l’équipe, avec son palier ou sa sortie de course. En mouvement réduit, le bilan apparaît immédiatement.

Les captures proviennent de Chromium avec des données synthétiques. La recette vérifie aussi un scénario de douze joueurs dans l’arène, la lisibilité du palier après l’attaque et la conservation de la trajectoire après réception d’un nouvel état réseau.
