# Grand Soir — cérémonies de fin de jeu

Le résultat occupe le plateau. Le bouton « Classements » ouvre les scores de la partie et donne accès au classement de soirée dans une vue séparée. Fermer cette vue ramène au résultat. Une actualisation du même jeu préserve l’ouverture du panneau.

Les podiums utilisent le rang réel : deux premières places ex æquo reçoivent le même rang, la même mise en lumière et le même départ d’animation. Le Chronoscope applique le classement du moteur, points puis temps cumulé. La reconnaissance musicale du Bingo, le capital sécurisé du Maillon faible, le survivant déclaré et le classement alpin restent présentés dans leur univers. Une interruption affiche un bilan sans podium de victoire. Le mouvement réduit conserve les informations de la cérémonie.

[Planche des huit cérémonies](captures/tv-ceremonies-huit-jeux.webp). Captures Chromium de parties simulées en qualité légère, recadrées sur le cadre TV 16:9.

## Recette

- Les huit écrans de fin s’affichent dans Chromium. Le scénario vérifie aussi l’identité des médailles ex æquo, le départ simultané de leurs animations, la Frise départagée au temps, l’absence de podium après interruption, et la conservation du classement ouvert pendant une mise à jour.
- Le test de recette existant couvre quatre résolutions ainsi que le mouvement réduit. Il vérifie le rendu de la TV avec des états simulés. Pour produire les captures, utiliser `DECLIC_TV_CAPTURES=/tmp/declic-tv-captures node tests/browser-tv-verdicts.mjs` lorsque Playwright est installé.
- La banque sonore, les commandes de régie, le rendu sur téléviseur et la charge de 300 joueurs relèvent des autres étapes de validation.
