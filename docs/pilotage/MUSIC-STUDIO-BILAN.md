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
