# Cartoucheur

## État

Prototype intégré dans Déclic Party, proposé sur la branche `feat/cartoucheur-local-controller`. Il n’est pas fusionné ni déployé.

## Utilisation

- Dans la régie, ouvrir **Cartoucheur**.
- Avec une soirée réseau active, la fenêtre de commande s’ouvre et un QR code permet de l’ouvrir sur un téléphone ou une tablette du même réseau.
- Sans soirée réseau active, la fenêtre fonctionne sur le même ordinateur que la régie. L’association à un autre appareil nécessite une soirée réseau active.
- Les effets sonores sont joués par l’ordinateur de régie. Les effets visuels sont envoyés à l’écran TV connecté à la soirée.
- Les fichiers personnalisés se chargent depuis le cartoucheur. Le bouton **Modifier** permet de supprimer les fichiers ajoutés.

## Affichage et fichiers

- Une page fixe sans défilement ni balayage : sections « Effets sonores » et « Effets visuels » séparées.
- Composition en deux colonnes en paysage et deux sections empilées en portrait.
- Maximum de 8 fichiers personnalisés par catégorie, 10 Mo par fichier et 50 Mo au total.
- Formats audio : MP3, WAV, OGG. Formats visuels : PNG, JPG, WebP, GIF.
- Les fichiers sont stockés dans la bibliothèque locale de l’application et suivent la durée de conservation de la soirée associée.

## Vérifications réalisées

- Syntaxe JavaScript du fichier principal et compilation locale.
- Suite existante : 150 tests réussis.
- Vérification d’intégration locale : association, téléversement, lecture du fichier, relayage d’un son et d’un effet visuel.

## À vérifier ensuite

- Faire essayer la fenêtre sur le matériel Batocera, une tablette et un téléphone.
- Valider les dimensions visuelles et l’emplacement final du bouton en régie.
- Vérifier le son depuis la sortie audio choisie par l’animateur.
