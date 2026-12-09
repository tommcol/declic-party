# Déclic Music Studio — bilan de livraison, 9 décembre 2026

## Statut
Développement principal livré, validation utilisateur et essais sur la collection réelle encore nécessaires. Branche show-experience exclusivement. Référence fonctionnelle : 1fd3496f1b5828296a331aae079de1ba0360090c. Ne pas considérer ce bilan comme une validation définitive de l'expérience utilisateur.

## Fonctionnalités livrées
- Catalogue éditorial de 5 380 références, enrichissement et corrections dans la base locale SQLite, sans réécriture du catalogue intégré.
- Recherche Deezer par artiste exact ou titre, sélection multiple et indication des morceaux présents, nouveaux, conflictuels ou exclus. Import et actualisation des playlists publiques. Une référence n'est pas nécessairement un extrait jouable.
- Classement déterministe : genres déclarés, genres d'album, correspondance vers les catégories existantes et consensus du catalogue par artiste. Aucun appel Gemini dans le parcours de classement. Genres incertains à vérifier. Pas de classification fiable par proximité acoustique seule.
- Indexation différentielle à l'ouverture de Music Studio (désactivable) ; pas de surveillance permanente. Originaux MP3 conservés. Enrichissement complémentaire déclenché dans l'assistant.
- Identification facultative des MP3 sans titre ou artiste par Chromaprint/AcoustID ; confirmation avant transmission de l'empreinte et de la durée, jamais le MP3.
- Analyse FFmpeg locale, tempo estimé, niveau, dynamique, répétitions, similarité acoustique et choix des extraits ; transfert des analyses et conservation des corrections d'extraits.
- Fiches musicales, modifications de présentation, année et catégories, corrections persistantes et réversibles ; consultation de la pochette. Listes de vérification paginées.
- Centre musical unique, huit accès, parcours existants conservés.
- Vinyl Factory : identification de la pochette correspondant à la référence Deezer jouée ; distracteurs privilégiant profils comparables et artistes distincts, exclusion des autres éditions du même morceau, respect du filtre explicite.
- Résilience des recherches : sauvegarde partielle, reprise des métadonnées différées, compteurs de progression réels.

## Tests effectivement vérifiés
GitHub Actions n°355 : 268 tests, 268 réussis, 0 échec, 0 ignoré ; suite navigateur réussie.
GitHub Actions n°356 : job check terminé avec succès, 269 tests, 269 réussis, 0 échec, 0 ignoré ; compilation locale réussie. Le scénario navigateur de choix des dossiers et des modes solo est réussi. La suite navigateur complète n°356 n'est pas encore confirmée lors de la rédaction.
- Rapport : https://github.com/tommcol/declic-party/actions/runs/48347661629
- Les tests des services musicaux externes utilisent des réponses simulées. Les mesures acoustiques incluent des signaux synthétiques. Aucune mesure de couverture réelle Deezer, de qualité perceptive ou de performance Batocera n'a été effectuée dans ce chantier.

## Recette sur l'installation utilisateur
Prérequis : mettre à jour show-experience par le mécanisme de mise à jour existant, soirée clôturée, sauvegarder les données locales et les configurations avant intervention. Ne pas supprimer le répertoire de données ou réinitialiser la bibliothèque. Vérifier la version publiée avant de démarrer.

1. Accueil animateur > Déclic Music Studio. Ouvrir les huit espaces et revenir au centre. Vérifier les compteurs.
2. Ajouter des titres : rechercher Mylène Farmer puis Désenchantée ; vérifier les statuts, sélectionner quelques titres absents et relancer la recherche. Attendu : pas de doublon, catégories fiables, incertitudes signalées.
3. Importer une playlist publique Deezer. Comparer les titres, actualiser la même playlist ; vérifier la conservation de la playlist et des corrections.
4. Analyse MP3 : vérifier le dossier configuré, commencer sur un petit échantillon de 50 fichiers, mesurer la durée et les ressources. Indexer à nouveau : les fichiers inchangés ne doivent pas être recalculés inutilement. Contrôler les extraits à l'écoute. Lancer l'enrichissement dans l'assistant.
5. Ouvrir une fiche, corriger une année et un genre ; vérifier les catégories, redémarrer puis réimporter. Vérifier la persistance et la réinitialisation de la correction.
6. Récupérer les pochettes par petits lots ; tester Vinyl Factory avec des interprètes comparables et vérifier à l'oreille que la bonne pochette est liée à l'extrait.
7. Si souhaité, configurer Chromaprint (fpcalc, paquet Debian libchromaprint-tools) et une clé applicative AcoustID DECLIC_ACOUSTID_CLIENT dans l'environnement du serveur local. Tester un MP3 autorisé sans métadonnées sur une copie de travail ; ne jamais publier la clé. Cette étape est facultative.
8. Ouvrir une soirée et vérifier que les traitements d'analyse et les corrections verrouillés refusent l'exécution. Ne pas lancer les enrichissements ou récupérations massives pendant la soirée.

## Limites / décisions restant à valider
- Pas de discographie Deezer exhaustive garantie, ni d'accès complet aux fichiers Deezer ; disponibilité externe variable. Les références ne sont pas toutes jouables.
- Le catalogue initial n'est pas enrichi intégralement ni couvert intégralement en pochettes par ce seul développement.
- Réidentification complète d'un morceau déjà renseigné, changement libre de pochette, fusion de versions et reconnaissance certaine des refrains : non livrés. Les changements de présentation conservent l'identité historique. All-In-One reste une option locale distincte.
- Beets, Librosa et Essentia n'ont pas été ajoutés ; FFmpeg et les algorithmes internes répondent au premier périmètre, Chromaprint reste facultatif.
- Le classement par consensus et les profils acoustiques sont des estimations, pas des vérités musicales. Affiner les catégories sur la collection réelle après retour de l'utilisateur.
- Aucun déploiement, accès au dossier MP3 de l'utilisateur, installation de paquet ou modification de Batocera / Cloudflare n'a été réalisé. Les vérifications utilisateur ci-dessus ne sont pas déclarées effectuées.
- Les fonctionnalités avancées non livrées sont reportées, pas supprimées du périmètre futur sans accord. Clôturer le développement principal, puis procéder à la recette et aux corrections concrètes ; ne pas annoncer une validation définitive avant accord utilisateur.

Historique technique détaillé : MUSIC-STUDIO-CLASSEMENT.md.

## Additif de livraison : Disney & Pixar / Reprises (9 décembre 2026)

Cet additif actualise le bilan principal ci-dessus.
- Catalogue : 5 521 références initiales, soit 141 références nouvelles. Référentiel d'extension de 69 films et téléfilms, 154 couples titre/interprète (dont des références déjà existantes). Les références antérieures sont conservées ; les tags Disney erronés de trois morceaux non-Disney sont corrigés.
- Music Studio : neuf accès, dont un espace Disney & Pixar avec consultation par film et playlist Disney globale. Le classement automatique par bande originale repose sur le nom exact d'une œuvre connue et le label Disney déclaré. La couverture n'est pas exhaustive ; les versions françaises, les crédits précis et la disponibilité audio sont à enrichir et vérifier sur la bibliothèque réelle.
- Reprises : recherche dans les deux sens dans le catalogue éditorial et, à l'enrichissement des nouveaux morceaux ou sur demande dans une fiche, recherche MusicBrainz par identité exacte ou ISRC. Les liens de composition sont des suggestions, pas une preuve de l'identité de la première version. Confirmation humaine de la paire avant ajout au jeu, deux références actives nécessaires, validation réversible et persistante. Exclusion d'un des morceaux : paire dynamique désactivée. Les modes et règles existants sont conservés.
- Publications fonctionnelles : 4dcc6bcc31812b87b6abcc3419f2cb8612a20b0a (Disney), a5442db9ca11ed0dfb3f47badf81a430c4a11a9e (recherche), c6bc0668abfc0331e57377987839c65a52e437e2 (validation), 8c85dd2f37e7f54796becdb59862cdd53f1d0b56 (test d'intégration).
- Les compilations 360–362 ont échoué sur un test serveur conservant l'ancien total du catalogue ; assertion corrigée. Compilations 363, 364 et 365 vérifiées réussies, 271 tests réussis, zéro échec, zéro ignoré, suite navigateur réussie. Rapport de référence : https://github.com/tommcol/declic-party/actions/runs/48364786410 . Le test d'intégration de la compilation 364 simule MusicBrainz et vérifie validation, persistance, exclusion et retrait : https://github.com/tommcol/declic-party/actions/runs/48364619172 .
- Recette utilisateur complémentaire : ouvrir Disney & Pixar, consulter plusieurs films, lancer une partie avec la playlist globale après vérification des extraits ; rechercher les versions d'un morceau depuis sa fiche, ajouter une reprise absente, confirmer la paire uniquement après vérification de l'original, tester les sens de jeu et retirer une paire de test. Vérifier également l'enrichissement d'un nouveau morceau provenant d'une bande originale Disney reconnue.
- Limites : aucune récupération massive de fichiers musicaux, aucun test réel des fournisseurs ou sur Batocera effectué. La recherche de versions intervient dans l'enrichissement des métadonnées, pas dans le calcul acoustique FFmpeg seul. Le développement de cet additif est clôturé ; la validation utilisateur et la couverture réelle restent ouvertes.

## Retours utilisateur : simplification Music Studio et vérification audio
L'accès Music Studio ouvre directement Toutes les musiques ; la page intermédiaire des cartes n'est plus utilisée par les raccourcis. Les paramètres ne présentent plus trois outils musicaux redondants. Les fonctions restent disponibles dans la barre commune de la bibliothèque, y compris les affiches et la sélection Deezer. La fiche comporte cinq onglets conservant les saisies lors des changements d'onglet. Les associations cinéma/TV peuvent être corrigées avec le nom de l'œuvre, dans des champs persistants séparés des corrections de genre. La recherche d'extrait retire le nom d'œuvre uniquement lorsqu'il encadre explicitement le titre ; les crédits de duo sont contrôlés sur le détail fournisseur si nécessaire. Les statuts audio distinguent non recherché, ancien échec, aucune correspondance, ambiguïté, extrait indisponible, erreur fournisseur et extrait vérifié. Les tests simulent Shallow ; disponibilité réelle non confirmée. Les deux identifiants historiques de Shallow sont conservés pour éviter une perte de statistiques ; fusion non réalisée. La sélection manuelle d'une autre version, l'album modifiable et la refonte du moteur d'import complet restent ouverts. Aucun déploiement Batocera.

### Accès unique au Music Studio
Le raccourci de gestion musicale est réservé à l’accueil animateur ; le doublon dans Paramètres et outils est retiré. Motion Studio, le Tyrolien 3D et les réglages restent indépendants. La barre commune et la bibliothèque sont inchangées. Le test navigateur est adapté pour contrôler l’absence du doublon et l’accès à l’analyse MP3 depuis l’accueil. Validation visuelle et Batocera restant à effectuer.

## Catalogue VF et doublons — premier lot
Regroupement de six familles d’alias éditoriaux dans les listes actives et les candidats de jeu, sans supprimer les identifiants historiques, les exclusions, les associations ou les fichiers. Le représentant conserve son ID ; priorité à un MP3 disponible, puis à une association audio enregistrée. Les cas de même ISRC, identifiant Deezer ou crédits normalisés sont signalés dans Vérifications > Doublons et éditions à vérifier, sans fusion automatique des cas incertains. Les variantes anglaises de sept chansons adaptées en français sont retirées des catégories écran lorsque la VF est présente et active ; elles restent dans le catalogue général. Sources des trois albums VF : https://music.apple.com/us/album/la-reine-des-neiges-bande-originale-fran%C3%A7aise-du-film/1440634060 ; https://music.apple.com/us/album/vaiana-la-legende-du-bout-du-monde-bande-originale/1440631644 ; https://music.apple.com/us/album/encanto-la-fantastique-famille-madrigal-bande-originale/1594753120 . Les autres films et dessins animés restent à contrôler titre par titre. Les échecs de lecture temporaires ne masquent plus la source connue dans l’interface ; les MP3 locaux et extraits déjà vérifiés sont ignorés par le scan automatique. Pas de fusion des statistiques historiques, ni migration des imports, ni planification persistante des nouvelles tentatives dans ce lot. Tests d’intégration adaptés ; validation CI et Batocera requises.

### Accès direct au contrôle des extraits
Le bouton « Vérifier automatiquement les extraits Deezer » est rétabli dans Toutes les musiques, avec progression visible au-dessus de la liste. Il utilise le même scan du catalogue que Pochettes & extraits ; pas de deuxième moteur ni nouvelle recherche des extraits déjà validés. Test navigateur ajouté avec réponse simulée, exécution à confirmer.

### Compteurs audio et pochettes
Les compteurs distinguent les MP3 locaux, extraits Deezer précédemment validés, associations non contrôlées, titres non recherchés, indisponibles, sans correspondance, ambigus et anciens résultats. Le scan ne compte plus une URL conservée après échec comme une nouvelle réussite. Les pochettes sont réparties en adresses distantes, images locales et manquantes, sur les mêmes références actives que la bibliothèque. L’extraction des images intégrées aux MP3 reste disponible. Aucun téléchargement massif de pochettes Deezer ajouté sans autorisation de stockage vérifiée. Tests API adaptés, exécution intégrale non réalisée.
