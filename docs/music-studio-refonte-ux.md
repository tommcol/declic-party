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
- La sélection multiple exporte des références JSON sans toucher aux playlists, MP3 ou corrections manuelles. Les préécoutes utilisent le lecteur persistant déjà livré au chantier 01.
- La collection est mise en cache en mémoire à la première ouverture des vues qui nécessitent les pistes; les images de liste sont chargées paresseusement. Les vues titres et artistes n'ont pas encore leur tri/colonnes configurables ni les filtres détaillés combinables prévus au cahier des charges.

### Vérifications du bloc

- Tests unitaires locaux de l’alphabet, des accents, du tri naturel et de la tolérance aux fautes : 4 réussis.
- Syntaxe JavaScript du module Music Studio : `node --check public/music-library.js` réussi après récupération de la version publiée.
- Sur le commit `08ebb55`, la suite GitHub Actions complète a réussi : vérification des règles et compilation, puis parcours Playwright couvrant l'ouverture de Music Studio, la recherche locale de « A Star Is Born (Shallow) », le lecteur persistant et la vue Albums avec ses 28 commandes alphabétiques, ainsi que les parcours TV, régie, jeux, audio et mode solo.
- Les 4 tests unitaires ciblés de l’alphabet, des accents, du tri naturel et de la tolérance aux fautes passent également en local; `node --check` passe pour le module de bibliothèque, son index de recherche et le script de compilation.
- La suite navigateur ne contient pas encore de catalogue rempli pour vérifier les résultats alphabétiques lettre par lettre ou les comptes de données réelles. La consultation sur Batocera et l’essai sur la bibliothèque musicale réelle restent à faire.


Le mode Albums garde maintenant chaque référence séparée, faute d'identifiant d'édition fiable dans le modèle actuel. Le regroupement des pistes en album complet attend des identifiants de release vérifiés dans le chantier 04.


### Avancement et limites du chantier 02

Le bloc de navigation et de recherche est publié sur `show-experience`. Estimation actuelle du chantier 02 : **65 %** du travail logiciel prévu. Restent notamment les filtres détaillés combinables, le réglage des colonnes et des tris avancés, des actions groupées de modification/playlist, ainsi que des vues de versions live/reprises et de médias audiovisuels fondées sur des champs structurés. Ces champs manquent ou ne sont pas suffisamment fiables dans le modèle actuel; aucune valeur n’est inventée. Les associations existantes, corrections manuelles et fichiers MP3 n’ont pas été modifiés par ce bloc. Les tests Batocera sont exclus du pourcentage et attendent l’essai local de l’utilisateur.
