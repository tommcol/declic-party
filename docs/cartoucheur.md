# Cartoucheur

## État

Intégré à la branche `show-experience`. L’ouverture sur tablette se fait par une adresse fixe et un code unique affiché dans la régie.

## Utilisation

- Dans la régie, ouvrir **Cartoucheur**.
- Avec une soirée réseau active, la fenêtre de commande s’ouvre sur le PC. La régie affiche l’adresse fixe `/cartoucheur` et un code cartoucheur propre à cette soirée.
- Sur la tablette, enregistrer l’adresse fixe dans les favoris, puis saisir le code. Celui-ci change à chaque soirée; le favori reste le même.
- Les sons déclenchés sur la tablette sont relayés vers la régie; les visuels sont envoyés à l’écran TV connecté.
- L’effet visuel **Révélation** est reconnu par la TV. Une erreur de commande ne supprime pas l’association de la tablette; seuls un accès refusé ou une soirée expirée demandent une nouvelle association.
- Dans la régie, **Retour**, **Écran TV** et **Cartoucheur** sont regroupés à gauche, à la place de l’ancien bouton d’ouverture TV. La fenêtre « Cartoucheur prêt » peut être fermée avec le bouton ×.
- Sans soirée réseau active, la fenêtre fonctionne sur le même ordinateur que la régie. L’association à un autre appareil nécessite une soirée réseau active.
- Les effets sonores sont joués par l’ordinateur de régie. Les effets visuels sont envoyés à l’écran TV connecté à la soirée.
- Les fichiers personnalisés se chargent depuis le cartoucheur. Le bouton **Modifier** permet de supprimer les fichiers ajoutés.

## Affichage et fichiers

- Une page fixe sans défilement ni balayage : sections « Effets sonores » et « Effets visuels » séparées.
- Composition en deux colonnes en paysage et deux sections empilées en portrait.
- Maximum de 8 fichiers personnalisés par catégorie, 10 Mo par fichier et 50 Mo au total.
- Formats audio : MP3, WAV, OGG. Formats visuels : PNG, JPG, WebP, GIF.
- Les fichiers sont stockés dans la bibliothèque locale de l’application et suivent la durée de conservation de la soirée associée.

## Vérifications

- Suite Node : 151 tests réussis, dont l’ouverture de `/cartoucheur`, la validation des codes, le relais d’un son vers la régie et l’effet Révélation sur la TV.
- Compilation locale réussie et syntaxe JavaScript vérifiée.
- À valider après la mise à jour sur Batocera : ouvrir l’adresse fixe sur la tablette, saisir les codes, enregistrer le favori et lancer un effet.
- Le test Chromium automatisé n’a pas pu démarrer ici car Playwright n’est pas installé.
- Les effets sonores sortent par le PC animateur. Les effets visuels apparaissent sur la TV connectée à la soirée.
