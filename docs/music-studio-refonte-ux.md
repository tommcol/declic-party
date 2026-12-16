# Music Studio — refonte ergonomique (chantier 01)

## État de cette livraison

Première intégration de la nouvelle organisation dans `show-experience`. Le raccourci Music Studio de l’accueil ouvre désormais le tableau de bord; les six espaces y sont réellement accessibles. Les écrans et opérations existants restent réutilisés, avec les raccourcis techniques conservés dans un groupe secondaire.

## Changements livrés

- Accueil Music Studio organisé autour de **Ma bibliothèque**, **Mes playlists**, **Découvrir**, **À vérifier**, **Mes jeux** et **Automatisation**.
- Tableau d’inventaire alimenté par `/api/library` : références actives, MP3 locaux, extraits vérifiés auparavant, pochettes manquantes, années à examiner et doublons à examiner.
- Page **Mes jeux** présentant les huit jeux actifs du dépôt. Les états détaillés et les taux de préparation ne sont pas inventés : les relations entre chaque jeu et ses ressources ne sont pas encore calculées.
- Page **Automatisation** donnant accès aux outils déjà présents : analyse des MP3, import Deezer, pochettes et extraits, affiches, classification par transfert et sélection Deezer pour jouer.
- Navigation cohérente dans la bibliothèque. Les raccourcis techniques historiques restent disponibles dans un groupe secondaire, afin de préserver les parcours existants.
- Note de continuité ajoutée dans ce document.

## Préservation

Cette livraison ne touche ni aux fichiers musicaux, ni aux corrections/catalogues, ni aux MP3, ni aux règles des jeux, ni aux services distants. Aucun nouveau service payant ou dépendance n’est ajouté. Les changements de code sont isolés sur `show-experience` et peuvent être annulés en revertant les commits dédiés.

## Vérifications réellement effectuées

Workflow GitHub Actions du commit `cc847a4d741764e50bdd450851e4544690214429` : **succès** pour les deux jobs (`check` et `tv-browser`).

- `npm test`
- Compilation du serveur local via `buildLocal()`
- Parcours navigateur du tableau de bord, des six espaces, du retour vers l’accueil, de la bibliothèque, du choix et de la mémorisation des dossiers, de l’import, des pochettes, des affiches, de l’analyse MP3 et de l’éditeur de fiche
- Tests navigateur des huit jeux, reconnexion, lecture audio, animations TV, GPU/secours 2D, roulettes, commandes de manche, Bingo et bilan après élimination

Le premier parcours a détecté la disparition de raccourcis techniques; ils ont été restaurés dans le groupe secondaire. Le test de navigation a ensuite été adapté aux nouveaux retours entre bibliothèque, tableau de bord et accueil. Les deux jobs du dernier commit ont réussi. Ces tests GitHub ne remplacent pas l’essai sur l’installation Batocera du créateur.

## Suite nécessaire pour achever le chantier

- Étendre l’interface détaillée des titres, artistes, albums, œuvres, playlists et fiches sans casser les écrans actuels.
- Développer une recherche globale et un lecteur persistant à travers les espaces.
- Construire le centre de vérification et les parcours de correction individuelle/en série avec tous les statuts attendus.
- Relier les préparations des jeux à des critères vérifiables et afficher leurs ressources manquantes.
- Ajouter les écrans avancés prévus pour la mutualisation, l’import complet des playlists, les paramètres, l’historique, l’interruption/reprise et les prochaines expériences musicales.
- Effectuer la validation sur Batocera et tablette.

Les éléments de cette liste sont des travaux à venir, pas des fonctions déjà livrées.
