# Grand Soir — Motion Studio

Laboratoire autonome de Déclic Party. Le répertoire `motion-studio/site`
contient le site déjà compilé. Aucun paquet à installer pour l'utiliser.

## Lancer

- Version autonome : télécharger puis ouvrir `Grand-Soir-Motion-Studio.html` dans Chromium, Chrome ou Edge.
- Version réseau local : depuis `motion-studio`, exécuter `node serve.mjs`, puis ouvrir
  [le studio local](http://localhost:3120/) ou `http://ADRESSE-DE-BATOCERA:3120/`.
  Le port est configurable avec `node serve.mjs 3120`. Ctrl+C arrête uniquement le laboratoire.
- Écran TV : cliquer sur **Ouvrir l’écran TV**, déplacer la fenêtre sur le téléviseur et
  passer en plein écran. Pour le son, cliquer sur **Activer le son TV** dans cette fenêtre.
  Les commandes de régie pilotent cette fenêtre sur le même navigateur et ordinateur.

Choisir un jeu, puis cliquer sur **Démo du jeu**. Pour comparer à l’identique,
utiliser **Comparer** et choisir les deux variantes ou les deux modes de décor.
Le numéro de scénario, le nombre de joueurs, les équipes et le scénario fixent les événements.
La galerie donne quatre effets par univers, chacun ouvrant une scène de
démonstration. Les trois transitions restent indépendantes de ces effets.
**Comparer les effets** garde le même décor et la même transition pour les
deux écrans. Les démonstrations choisissent automatiquement un effet adapté
à la scène. Les notes anciennes restent accessibles avec **Aucun effet**.
Les évaluations sont propres au navigateur utilisé. Exporter le JSON pour conserver ou transmettre les choix.

## Construire et tester

```sh
node build.mjs
node build.mjs --standalone Grand-Soir-Motion-Studio.html
node serve.mjs
```

Le test `tests/chromium.mjs` utilise Playwright (dépendance de test externe) et Chromium.
Le chemin du paquet Playwright est configurable via `PLAYWRIGHT_MODULE` et le navigateur
via `CHROMIUM`. Fournir le fichier HTML autonome en argument pour vérifier l'ouverture
hors réseau. Les sources Python régénèrent les médias seulement si nécessaire.

## Publication statique

Dans Cloudflare Pages, importer `tommcol/declic-party`, choisir
`motion-studio` comme branche de production, indiquer `motion-studio` comme répertoire racine et
`site` comme dossier de sortie. Laisser la commande de compilation vide. Désactiver les déploiements de
prévisualisation des autres branches. Le dépôt contient les médias et le HTML compilé.
Le dossier servi se compose uniquement de fichiers statiques. Le serveur Node
facultatif se trouve en dehors de ce dossier et sert uniquement en local.

Pour revenir à une version antérieure du laboratoire, restaurer un déploiement
dans ce projet Pages ou utiliser un commit antérieur de la branche du laboratoire.
Les animations restent à valider visuellement avant leur intégration à la production.

## Vérifications réalisées

- Suite Chromium avec WebGL désactivé : 59 scènes exercées sur trois variantes
  et trois positions chacune (531 rendus). Vérification des dix séquences et
  de la démonstration de soirée, des commandes, du son Web Audio et de son
  arrêt, de la fenêtre TV cadrée en 16:9 sur un écran carré, des réglages et de
  l’export JSON. Le fichier autonome a été ouvert sans requête HTTP.
- Sur le décor Studio 54 côté Chromium automatisé, une mesure courte a donné
  30 i/s en léger, 53 i/s en standard et 31 i/s en spectaculaire. La charge
  et les résultats dépendent du navigateur, du décor et du matériel. Après
  18 ouvertures/fermetures de la comparaison, un seul Canvas restait dans la
  régie. Le tas JavaScript après collecte est passé de 2,06 à 2,26 Mo.
  Ce contrôle court ne couvre pas toute la mémoire graphique sur une soirée.
- En ligne, ouverture du studio, comparaison et lancement de la séquence
  de soirée vérifiés dans Chrome. Cloudflare indique que le déploiement
  n’utilise aucune fonction. Le plus gros fichier servi pèse environ 98 Kio.
- Restent à vérifier sur l’installation Batocera réelle : fluidité sur
  plusieurs jeux d’affilée, sortie sonore sur la TV et lisibilité à distance.
  La validation artistique reste à faire.

## Architecture

- `src/catalog.js` définit les univers, les événements publics, les variantes et les séquences.
- `src/engine.js` conduit la scène par repères déterminés. Le rendu prend un état
  contenant un identifiant d’événement, une progression, un décor et des données agrégées.
- `src/simulation.js` fournit des événements fictifs reproductibles. Les règles de
  production restent dans Déclic Party. Les scènes spécialisées représentent des cas
  visuels, dont les trois déplacements du Tyrolien sur un scénario de démonstration.
- `src/stage.js`, `src/content.js` et `src/mechanics.js` dessinent le cadre 1920 × 1080,
  les éclairages et les animations. CSS assure la mise à l’échelle et les bandes noires.
- `src/audio.js` synthétise les sons originaux et analyse leur amplitude. En mode muet,
  un signal périodique maintient les décors réactifs.
- `src/app.js` pilote les commandes, les préférences et la synchronisation avec
  l’écran TV. Pour une intégration réelle, adapter les événements publics du jeu à
  l’état attendu par la scène et remplacer les agrégats fictifs. L’animation
  consomme l’état de jeu et ne calcule aucun score de production.

La méthode 2,5D anime l’illustration de fond, les plans avant et les lumières à
des vitesses distinctes. La boucle vidéo WebM est une couche atmosphérique
silencieuse de six secondes en complément du décor original. L’hybride l’associe
au travelling et aux effets Canvas. La qualité légère rend à 960 × 540 et privilégie
la composition Canvas sans vidéo. Les modes standard et spectaculaire rendent à
1440 × 810 et 1920 × 1080. Les résultats sur Batocera et sur le navigateur du
téléviseur restent à mesurer sur le matériel réel.

## Recherche et inventaire des sources

| Référence | Adaptation dans le laboratoire | Utilisation et droits |
| --- | --- | --- |
| [Branche show-experience](https://github.com/tommcol/declic-party/tree/show-experience), `public/show.css`, `public/show.js`, `docs/SUIVI-TV-PAR-JEU.md`, `docs/REVELATIONS-TV.md` | Inventaire des scènes et des mécaniques, cadrages de l’atlas, continuité avec les plateaux actuels. | Illustrations du projet Déclic Party, réservées au projet. |
| Grand-Soir-Les-Univers.html, référence fournie | Cinq illustrations recadrées et compressées en WebP. Les deux états jouables, les arrivées et les révélations ont guidé le rythme de la nouvelle régie. | Visuels fournis pour ce projet. Aucun script recopié. |
| [CapCut, Guess the Song](https://www.capcut.com/explore/guess-the-song/7497645260010997761) et [Quiz musical en une seconde](https://www.youtube.com/watch?v=1SAmYskceg0) | Accroche courte, extrait puis arrêt franc et grand repère temporel, adapté à la scène Impulsion. | Inspiration. Aucun extrait ni modèle repris. |
| [Motion de Spotify Wrapped](https://www.valeriebourdon.com/wrapped24.html) et [Habillage TNT Sports](https://dnl.tntsports.co.uk/sb/english.pdf) | Déplacements typographiques lisibles, progression, passage de relais du leader, cadre stable pendant le déplacement des scores. | Inspiration. Aucun média repris. |
| [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/seek%28%29/), [Anime.js](https://animejs.com/) et [Phaser](https://phaser.io/) | Repères nommés, état calculé à un instant donné, transport et variantes synchronisés. Une horloge native commune suffit aux scènes actuelles. | Documentation, aucun paquet embarqué. |
| [PixiJS ParticleContainer](https://pixijs.com/8.x/guides/components/scene-objects/particle-container), [rendu PixiJS](https://pixijs.com/guides/components/renderers/) et [démonstrations Three.js](https://threejs.org/examples/) | Particules préallouées, densité par qualité, éclairages composés et retournement simulé des pochettes. Canvas 2D couvre la scène et le secours graphique avec le même moteur. | Documentation, aucun paquet embarqué. |
| [Codrops, profondeur et balayage](https://tympanus.net/codrops/2025/03/31/webgpu-scanning-effect-with-depth-maps/) et [Blender, F-curves](https://docs.blender.org/manual/en/latest/editors/graph_editor/fcurves/index.html) | Décalage de plans et couche de brume périodique. Les positions de la vidéo sont calculées sur un cycle complet pour éviter le saut de boucle. | Inspiration technique, boucle originale. |
| [MDN AnalyserNode](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode) et [Howler](https://howlerjs.com/) | Déclenchements audio et amplitude reliés aux éclairages. Le navigateur synthétise les jingles et les extraits. | API native, aucun paquet ni son tiers embarqué. |
| [Rive](https://rive.app/), [LottieFiles](https://lottiefiles.com/) et [Kenney Interface Sounds](https://kenney.nl/assets/interface-sounds) | Formats et sons étudiés. Les effets visuels procéduraux restent contrôlables au même instant que le simulateur. | Aucun runtime, fichier d’animation, ou son tiers redistribué. |
| `site/media/atmosphere.webm`, jingles et motifs de pochettes | Ressources originales générées spécialement pour le studio. | Créations du projet Déclic Party, avec leur source de génération. |

Pour produire une seconde boucle hors ligne avec Blender ou un outil vidéo,
conserver le cadrage d’origine en 16:9, caméra fixe, sans texte ni ajout de
structures. Animer doucement les reflets, les projecteurs ou la météo selon
l’univers. Préparer six secondes en 960 × 540 à 24 i/s, sans son. La fin doit
revenir dans les mêmes conditions lumineuses et aux mêmes positions que le
début. Exporter en WebM et tester la coupure de boucle avant d’incorporer le fichier.
