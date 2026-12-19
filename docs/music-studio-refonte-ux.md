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


## Chantier 02 — navigation de la bibliothèque (livré)

- Ajout des vues Titres, Artistes, Albums, Playlists et Films / séries / œuvres, reliées à la navigation Music Studio.
- Ajout d'une barre alphabétique commune `TOUS — A–Z — #`, avec comptage réel, lettres inactives désactivées et normalisation des accents. Les chiffres, les noms non latins et les libellés vides restent accessibles sous `#`.
- Recherche locale étendue aux champs présents dans le catalogue (titre, artiste, album, année, genre, origine et œuvre). La consultation n'appelle pas Deezer.
- Les détails artiste / album / œuvre sont produits à partir des pistes actuellement reliées au catalogue. Les types de version, collaborateurs et informations d'édition absents du modèle ne sont pas inventés; les éditions d'album restent à confirmer.
- Filtres combinables affichés uniquement pour les champs présents : artiste, album, genre, origine, année, décennie, playlist, langue, version, jeu, MP3, extrait, pochette, vérification, popularité et difficulté. Les tris avancés apparaissent seulement lorsque le catalogue contient ces valeurs.
- Colonnes de la liste des titres personnalisables et mémorisées localement. Sélection multiple avec export JSON et comparaison de 2 à 4 références.
- Ajout et retrait groupés des titres sélectionnés dans les playlists manuelles disponibles. Confirmation demandée; les autres associations, corrections de fiche, chansons et fichiers sont conservés. Une erreur partielle est signalée après actualisation du catalogue.
- Les préécoutes utilisent le lecteur permanent déjà livré au chantier 01. La collection est mise en cache à la première ouverture et les pochettes sont chargées progressivement. La vue Playlists sépare les titres exploitables, les extraits, les MP3 locaux et les ressources audio manquantes lorsque les associations sont complètes.
- Les œuvres utilisent le registre local déjà disponible pour montrer les affiches et années documentées. Le registre est chargé une fois à l’ouverture du mode, sans recherche Deezer. Un titre commun à un film et une série reste séparé; une affiche ou année ambiguë n’est pas appliquée.
- L’action groupée « Préparer les vérifications » dresse la liste des champs manquants pour les chansons sélectionnées et l’exporte en JSON. Elle ne modifie pas les fiches et ne lance aucune recherche externe.

### Vérifications du bloc

- Tests unitaires locaux de l’alphabet, des accents, du tri naturel, de la tolérance aux fautes et des filtres combinés : 5 réussis.
- Syntaxe JavaScript du module Music Studio : `node --check public/music-library.js` réussi après récupération de la version publiée.
- Sur le commit `73b4321`, la suite GitHub Actions complète a réussi : tests de compilation et règles, parcours Chromium de la bibliothèque (filtres, tris, colonnes, comparaison, ajout/retrait groupés et compteurs d’une playlist importée), mode solo, TV, audio et jeux.
- Dernier commit de code testé : `1609c36`. Les jobs GitHub Actions `check` et `tv-browser` (run 537) ont réussi.
- Les 7 tests unitaires locaux passent, dont un scénario de 6 000 références; le critère local de moins de 1,5 s est respecté. `node --check` passe pour les modules et le test navigateur.
- Le parcours Chromium vérifie aussi les filtres, tris, colonnes, comparaison, actions groupées, affiches d’œuvres et chargement paginé de 6 000 références.
- La bibliothèque réelle et l’installation Batocera restent à vérifier sur l’ordinateur de l’utilisateur. Le test de charge est une collection simulée, pas la collection réelle.


Le mode Albums garde maintenant chaque référence séparée, faute d'identifiant d'édition fiable dans le modèle actuel. Le regroupement des pistes en album complet attend des identifiants de release vérifiés dans le chantier 04.


### Avancement et limites du chantier 02

Le chantier 02 est achevé : **100 % du développement réalisable avec les données, ressources et limites de périmètre actuellement présents** est publié et vérifié. Les compteurs restent inconnus quand les relations d’une playlist sont incomplètes. Les identifiants d’édition, photos d’artistes, collaborations et types live/reprise ne sont pas fournis par le modèle actuel; leur enrichissement appartient aux chantiers 03/04 et n’est pas simulé. La vérification de la bibliothèque réelle et de Batocera reste à effectuer par l’utilisateur et n’est pas comprise dans ce pourcentage.


### Repères du benchmark logiciel (premier passage)

- [MusicBee](https://getmusicbee.com/) met l'accent sur une bibliothèque rapide pour retrouver et écouter des fichiers locaux. Son usage sert de repère ergonomique; aucun code ni service MusicBee n'est intégré.
- [Mixxx](https://manual.mixxx.org/2.5/en_gb/chapters/library) documente une liste triable, des colonnes configurables et une recherche qui filtre la vue courante. Ces principes sont repris dans la liste compacte, les colonnes mémorisées et la recherche locale.
- [MusicBrainz Picard](https://picard-docs.musicbrainz.org/en/v3.0/config/options_tags.html) peut écrire les métadonnées et les images dans les fichiers audio, et son option de nettoyage peut retirer des tags existants. Déclic Party conserve les corrections dans son catalogue et ne touche pas aux MP3 originaux.
- [beets](https://docs.beets.io/en/stable/guides/tagger.html) propose un mode d'import sans autotag et une base de bibliothèque séparée. Le principe d'une association contrôlée avec les données existantes est pertinent; aucun outil ou dépendance beets n'est ajouté.
- [Navidrome](https://github.com/navidrome/navidrome) est un serveur libre sous GPL-3.0 avec navigation de collections, artistes, albums et playlists. Il sert de référence pour la couverture des vues; aucun composant GPL n'est incorporé.

Ce premier passage n'est pas une revue exhaustive de tous les produits et forums cités au cahier des charges. Aucune dépendance externe n'a été ajoutée; les fonctionnalités livrées restent en JavaScript natif.

## Simplification des parcours (décembre 2026)

- Ajouter des titres visible directement, statut de correspondance Deezer et ouverture de la fiche existante; lien exact Deezer (y compris les liens compatibles avec le résolveur existant), recherche locale clairement distinguée de la recherche externe.
- Quatre groupes de fiche (Informations, Audio, Visuels, Utilisation) conservent les huit rubriques, leurs champs et les accès directs des anomalies.
- Retour depuis la fiche vers les résultats Deezer ou l'automatisation; accès aux ressources depuis À vérifier et aux traitements depuis Automatisation. Outils avancés repliés, raccourcis playlists et karaoké conservés. Live accessible depuis l'accueil.
- Aucune migration de données, suppression de chanson, fusion automatique ou changement des règles de jeu. Aucun changement de Cloudflare.
- Tests unitaires de couverture des rubriques et scénarios navigateur adaptés. Validation Batocera et tests de bout en bout à confirmer.


## Bibliothèque centralisée — maquette validée

Music Studio ouvre directement la bibliothèque. La recherche locale, les catégories, les titres incomplets et la fiche existante sont réunis. Les anciennes vues, les imports et les outils avancés restent accessibles depuis Réglages ou les commandes contextuelles. L’analyse peut viser un titre, une sélection, les résultats affichés, une catégorie/playlist ou le catalogue entier. La nouvelle commande `enqueue-library` enregistre les tâches de vérification, d’analyse audio et de doublons dans la file persistante déjà protégée pendant les soirées. Les corrections manuelles sont conservées. Le moteur approfondi est utilisé s’il est configuré. Les MP3 absents et les paroles nécessitant des droits et une synchronisation manuelle ne sont pas inventés; Karaoké reste accessible. L’analyse réelle sur Batocera et les parcours du navigateur doivent être validés sur l’installation locale.

La recherche LRCLIB existante peut aussi être mise en file, uniquement après confirmation explicite des droits d’utilisation. Seuls les MP3 dont les paroles sont absentes sont recherchés; les résultats sont importés en brouillon à vérifier, jamais validés automatiquement. Les recherches infructueuses et erreurs restent signalées.


### Correction de fluidité et de priorité

La bibliothèque récupère le catalogue actif par lots de 10 000 au lieu de 30, avec une interface affichée avant le chargement. Les demandes individuelles démarrent en priorité avec un clic, sans boîte de dialogue; les paroles restent optionnelles après confirmation des droits. Une vérification automatique en pause n’immobilise plus les autres tâches. Les vérifications préemptées sont sauvegardées avec leur file et leur curseur afin de reprendre sans effacer les résultats. Suppression des tâches et nettoyage de l’historique terminé disponibles; les résultats musicaux déjà enregistrés ne sont pas supprimés. Les soirées actives conservent leur protection. Simulation isolée du planificateur réussie; essai réel sur Batocera restant à faire.

## Parcours Studio unifié — décembre 2026

L'entrée animateur ouvre désormais le tableau Studio, avec trois actions principales, quatre filtres et un tiroir expert. Les compteurs sont issus du snapshot de qualité local : « Prêts à jouer » signifie source audio locale ou extrait vérifié associé et crédits présents, indépendamment des autres anomalies (ex. pochette). Les filtres peuvent se recouper. Une source n'est pas une garantie de compatibilité avec tous les jeux.

### Réemploi des API

- `GET /api/library/quality` : inventaire, qualité et vérifications.
- `GET/POST /api/library/automation` : file existante ; nouvelle commande `complete-studio`, pause, reprise et annulation par identifiant.
- `/api/library/music-studio`, `/api/library/assistant`, `/api/library/deezer-import` : dossier, indexation et import existants.
- `/api/library/track-card`, `/api/library/verifications`, `/api/library/version-previews`, `/api/library/manual-preview`, `PATCH /api/library/correction` : décision rapide sur une fiche.
- `GET/POST /api/library/studio-local` : association explicite d'un MP3 indexé non utilisé, sans déplacement de fichier.
- Affiches, ressources partagées, paroles, corrections groupées et règles d'automatisation restent accessibles dans Mode avancé.

Le traitement unique utilise la file JSON persistante existante et le curseur de vérification SQLite. Il indexe les MP3, vérifie les fiches incomplètes par étapes, applique les seuils de confiance existants et conserve les corrections protégées. La progression globale répartit les cinq étapes à poids égal (ce n'est pas une estimation du temps restant). Les recherches définitives infructueuses restent à vérifier, les erreurs temporaires réutilisent les délais de relance. La priorité soirée suspend automatiquement le travail entre opérations. La case Gemini, facultative, traite uniquement les tags éditoriaux ; aucune donnée factuelle issue de Gemini n'est enregistrée. Les quotas restent ceux de l'assistant existant.

Validation physique : tester l'import d'un dossier MP3, une playlist Deezer réelle, une ambiguïté de version, une année MusicBrainz et un extrait manquant sur Batocera. Vérifier la réactivité d'une soirée démarrée pendant chaque étape et reprendre après fermeture du navigateur. Les services externes restent soumis à leur disponibilité.
