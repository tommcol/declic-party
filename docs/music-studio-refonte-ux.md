# Music Studio — refonte ergonomique (chantier 01)

## État de la livraison

La structure ergonomique est intégrée à `show-experience`. L’accueil Music Studio est accessible depuis l’accueil animateur et présente les six espaces. Les opérations existantes sont conservées et reliées à cette nouvelle navigation.

## Changements livrés

- Tableau de bord avec six compteurs provenant de `/api/library`; chaque compteur ouvre son espace de traitement.
- Espaces **Ma bibliothèque**, **Mes playlists**, **Découvrir**, **À vérifier**, **Mes jeux** et **Automatisation**.
- Recherche globale sur les titres actifs, accès direct aux listes par titres, artistes, albums et œuvres.
- Index et fiche d’album construits à la demande à partir des références actives. Le regroupement utilise le nom d’album et l’artiste seulement; le code indique que l’édition n’est pas identifiée. Il ne fusionne aucune version et ne mutualise aucune pochette.
- Préécoute fixe qui reste visible entre les espaces Music Studio.
- Centre **À vérifier** avec les listes existantes et compteurs réels; correction en série avec précédent, passer, rechercher, écouter, enregistrer et reprendre après fermeture/rechargement.
- Espace **Mes jeux** montrant les huit jeux actifs. Les indicateurs de préparation détaillés restent absents tant que les données ne relient pas chaque jeu à ses exigences réelles.
- Espace **Automatisation** qui regroupe les outils déjà disponibles et conserve des raccourcis historiques dans le menu secondaire.
- Navigation responsive pour les longues listes d’albums, avec filtrage textuel.

## Données et fonctions préservées

Aucune modification n’a été faite aux fichiers musicaux, aux catalogues/corrections, aux MP3, aux règles de jeu ou aux services de Cloudflare. Aucun nouvel abonnement ni nouvelle dépendance n’est ajouté. Les changements de code sont isolés sur `show-experience`; les commits peuvent être annulés avec GitHub.

## Vérifications réellement effectuées

Commit de code testé : `e1cdbe7444cb6320e22ed17d1211bbd2e21c9f5e`. Les deux tâches GitHub Actions `check` et `tv-browser` sont **réussies**.

- `npm test`
- Compilation du serveur local via `buildLocal()`
- Parcours navigateur du tableau de bord, des six espaces, du retour vers l’accueil, de la recherche globale, du lecteur persistant et de l’index des albums
- Parcours existants d’import, de pochettes, d’affiches, d’analyse MP3, de mémorisation des dossiers et de correction d’une fiche
- Non-régression des huit jeux, reconnexion, lecture audio, animations TV, GPU/secours 2D, roulettes, commandes de manche, Bingo et bilan après élimination

Les tests ont été exécutés dans GitHub Actions. L’installation personnelle Batocera, la tablette et la bibliothèque réelle de plusieurs milliers de titres restent à essayer.

## Limites métier qui restent à traiter

Ces éléments exigent des données et décisions de modèle absentes du catalogue actuel. Aucune valeur n’est inventée pour les faire apparaître comme opérationnels.

- Critères et relations explicites entre jeux, playlists, chansons et ressources requises pour calculer la préparation par jeu.
- Détails d’enregistrement qui ne sont pas structurés aujourd’hui : collaborateurs séparés, année originale et année de la version, langue, durée, type de version et informations de paroles/karaoké.
- Provenance et mutualisation réversible des pochettes par édition d’album et des affiches par œuvre, avec priorité aux corrections propres à une piste.
- Ajout des médias par import local ou URL directe avec prévisualisation, puis synchronisation des ressources.
- Validation ergonomique sur l’installation Batocera et mesure de l’index des albums sur la collection réelle.

Les autres outils techniques évoqués dans le cahier des charges existent en partie dans l’application; cette livraison les regroupe sans prétendre compléter leurs fonctions métier futures.


## Chantier 02 — navigation de la bibliothèque (en cours)

- Ajout des vues Titres, Artistes, Albums, Playlists et Films / séries / œuvres, reliées à la navigation Music Studio.
- Ajout d'une barre alphabétique commune `TOUS — A–Z — #`, avec comptage réel, lettres inactives désactivées et normalisation des accents. Les chiffres, les noms non latins et les libellés vides restent accessibles sous `#`.
- Recherche locale étendue aux champs présents dans le catalogue (titre, artiste, album, année, genre, origine et œuvre). La consultation n'appelle pas Deezer.
- Les détails artiste / album / œuvre sont produits à partir des pistes actuellement reliées au catalogue. Les types de version, collaborateurs et informations d'édition absents du modèle ne sont pas inventés; les éditions d'album restent à confirmer.
- Filtres combinables affichés uniquement pour les champs présents : artiste, album, genre, origine, année, décennie, playlist, langue, version, jeu, MP3, extrait, pochette, vérification, popularité et difficulté. Les tris avancés apparaissent seulement lorsque le catalogue contient ces valeurs.
- Colonnes de la liste des titres personnalisables et mémorisées localement. Sélection multiple avec export JSON et comparaison de 2 à 4 références.
- Ajout et retrait groupés des titres sélectionnés dans les playlists manuelles disponibles. Confirmation demandée; les autres associations, corrections de fiche, chansons et fichiers sont conservés. Une erreur partielle est signalée après actualisation du catalogue.
- Les préécoutes utilisent le lecteur permanent déjà livré au chantier 01. La collection est mise en cache à la première ouverture et les pochettes sont chargées progressivement. La vue Playlists sépare les titres exploitables, les extraits, les MP3 locaux et les ressources audio manquantes lorsque les associations sont complètes.

### Vérifications du bloc

- Tests unitaires locaux de l’alphabet, des accents, du tri naturel, de la tolérance aux fautes et des filtres combinés : 5 réussis.
- Syntaxe JavaScript du module Music Studio : `node --check public/music-library.js` réussi après récupération de la version publiée.
- Sur le commit `73b4321`, la suite GitHub Actions complète a réussi : tests de compilation et règles, parcours Chromium de la bibliothèque (filtres, tris, colonnes, comparaison, ajout/retrait groupés et compteurs d’une playlist importée), mode solo, TV, audio et jeux.
- Dernier ajustement des compteurs Playlists : validation JavaScript locale réussie. Le test Chromium est inclus dans la suite GitHub déclenchée par le commit de cet ajustement.
- Les 5 tests unitaires locaux passent; `node --check` passe pour le code de bibliothèque et les tests navigateur.
- La suite navigateur ne contient pas de grand catalogue réel pour valider chaque lettre et ses comptages sur tes données. La consultation sur Batocera reste à effectuer.


Le mode Albums garde maintenant chaque référence séparée, faute d'identifiant d'édition fiable dans le modèle actuel. Le regroupement des pistes en album complet attend des identifiants de release vérifiés dans le chantier 04.


### Avancement et limites du chantier 02

La navigation, la recherche, les filtres, les tris, les colonnes, la comparaison et les actions groupées sur playlists manuelles sont publiés sur `show-experience`. Estimation actuelle du chantier 02 : **85 %** du travail logiciel prévu. Restent les informations non structurées dans le modèle (éditions d’albums, photos d’artistes, années et affiches d’œuvres, versions live/reprises), les statistiques de ressources pour les playlists dont les associations piste-playlist sont incomplètes, et les fonctions groupées de préparation aux vérifications. Aucune valeur discographique incertaine n’est inventée. La validation sur la bibliothèque réelle et Batocera reste à faire; elle n’est pas comprise dans le pourcentage.
