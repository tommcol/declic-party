# Plateaux du Grand Soir et cycle de soirée

Les huit décors de jeu déjà illustrés reçoivent une animation de révélation propre à leur univers. Projecteur au Grand Studio, piste lumineuse au Studio 54, repères au Chronoscope, rideaux à Ciné Palace, éclairages opposés à Battle Stage, sillons à Vinyl Factory, halo dans l’arène et onde de lumière dans Réaction. Le Tyrolien utilise toujours la mise en scène de ses déplacements sur son plateau alpin.

Ces effets sont attachés au décor permanent. Ils n’affectent ni les dimensions du plateau ni la position de la question ou des scores. Le Bingo, la Frise et le Maillon faible disposent de leur propre signal sonore à la révélation. Les animations respectent les réglages de la soirée et du navigateur.

Le prototype Grand Soir fourni et les décors déjà versionnés servent de référence visuelle. [PixiJS Open Games](https://github.com/pixijs/open-games/tree/cf9a69b), code sous licence MIT, a servi de référence pour les transitions d’état et le découplage entre rendu, tests et son. Déclic Party conserve son décor CSS et ses images existantes, sans intégrer de code ni d’assets graphiques ou sonores issus de ces jeux.

## Vérifications

- 136 tests sous Node.js 22.23.5. Le moteur conserve les scénarios existants de Bingo, de Frise, d’éliminations, de Reprises, de Cinéma, de Pochettes et du Tyrolien.
- Chromium vérifie les huit animations du décor et leur désactivation en mouvement réduit. Le cadre 16:9 est vérifié à 1280 × 1024, 1920 × 1080 et 3840 × 2160.
- Le parcours Chromium ouvre une soirée, inscrit un joueur, teste les roulettes et une manche, recharge la TV et le téléphone, clôture la soirée, ouvre l’archive et lit le fichier JSON réellement téléchargé. La nouvelle soirée reçoit un autre code et démarre avec une sélection de playlists vide.
- La répétition et les tests de navigateur emploient des données de test. La fluidité, le son et la lisibilité sur le téléviseur et le Wi-Fi de Batocera restent à mesurer en conditions réelles.

Retour arrière. Utiliser `git revert` sur le commit de ce lot. Les décors et les données de soirée ne nécessitent aucune migration.
