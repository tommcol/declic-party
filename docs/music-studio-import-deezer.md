# Music Studio — chantier 05 · Import des playlists Deezer

## Utilisation
1. Ouvrir Music Studio > Importer une playlist Deezer.
2. Coller le lien d’une playlist publique (URL complète, identifiant numérique ou lien de partage Deezer pris en charge).
3. Analyser : le nom, l’image disponible et les références sont affichés, avec les titres déjà présents, nouveaux, doublons et versions incertaines. Décocher les morceaux à écarter, éventuellement page par page, ou utiliser les boutons de sélection globale.
4. Lancer l’import. Les détails sont interrogés par lots de trois références différentes. Une pause arrête le traitement après le lot en cours. Fermer puis rouvrir Music Studio retrouve le dernier import et son point de reprise, y compris après un redémarrage du serveur. L’import est appliqué en une seule transaction après le dernier lot.
5. Le bilan indique les titres ajoutés/réutilisés, les références audio et pochettes associées, les conflits et les fiches incomplètes. Ouvrir la playlist, utiliser l’ordre Deezer ou un tri alphabétique, puis choisir « Utiliser pour jouer ». Les jeux appliquent toujours leurs propres critères de compatibilité (audio, année, pochette, œuvre, etc.).

Pour actualiser une playlist, sélectionner Actualiser. La même playlist locale est utilisée, les ajouts sont annexés dans l’ordre de la source, et les anciens titres ne sont supprimés ni de la bibliothèque ni de la playlist locale. Les exclusions choisies lors de l’import sont proposées lors d’une actualisation. Renommer modifie seulement le nom local. Pour enlever une chanson déjà présente, utiliser les associations manuelles de la fiche ou les actions groupées de la bibliothèque. Les choix manuels priment.

## Règles des données
- La date de l’édition Deezer n’est pas assimilée à la première sortie de la chanson : une année MusicBrainz concordante (ISRC, titre et artiste) sert au classement historique; sinon l’année Deezer reste une proposition et la fiche est à vérifier.
- Correspondances avec les identifiants Deezer et ISRC avant le texte. Les versions distinctes confirmées par ISRC différent sont conservées séparément; les conflits non résolus restent à vérifier, sans écrasement. Les MP3 locaux et corrections manuelles sont conservés. Une réédition avec même ISRC ne remplace pas une association existante.
- Genres issus des métadonnées ou consensus existant, catégorie d’artiste connue, Live et concerts sur indication explicite de version, français sur genre explicitement francophone, œuvres Disney uniquement selon le référentiel existant et preuve du label. Pas de classification international, cinéma/séries, reprise ou hit sur simple supposition. Les artistes hors référentiel apparaissent dans le navigateur d’artistes.
- Les pochettes Deezer sont associées par identifiant d’album partagé, sans télécharger des albums entiers. Réutilise les ressources et corrections des chantiers 03–04. Une affiche d’œuvre existante est reprise si le lien vers l’œuvre est fiable.
- Seuls les extraits officiellement disponibles par l’API Deezer sont référencés; aucun téléchargement d’enregistrement intégral, ni contournement de restriction. Une URL annoncée ne garantit pas la lecture dans la région de l’utilisateur. Aucun service payant imposé.

## Fiabilité et limites
Les métadonnées de playlist sont paginées (100 titres, plafond 2 000 positions). Une prévisualisation complète est nécessaire avant lancement; si cette lecture initiale est interrompue, relancer Analyser. Un seul import préparé par profil. L’instantané est conservé dans la SQLite de la bibliothèque. Les traitements évitent les titres déjà liés et mettent en cache les informations d’album pendant une heure. Un échec temporaire laisse les métadonnées manquantes à enrichir et suspend la progression entre lots; reprendre à volonté. Les références audio, pochettes, genres, années et métadonnées Deezer incomplètes sont accessibles dans À vérifier, les conflits de versions dans le bilan et les anomalies de la playlist synchronisée.

Précautions : la création/l’application de l’import est bloquée pendant une soirée. Les liens raccourcis ne suivent que les domaines de partage Deezer autorisés. Les playlists privées ne sont pas accessibles sans autorisation du fournisseur et ne sont pas importées par ce parcours. Les limites de la bibliothèque demeurent (10 000 ajouts locaux et 100 sources). Le bouton Annuler restaure le dernier état de modification de la bibliothèque déjà prévu par Music Studio, pas un historique illimité.

Sauvegarder le répertoire `DECLIC_DATA_DIR` application arrêtée. Aucune migration destructive ni modification du fichier MP3. Retour arrière logiciel : rétablir le commit précédent, application arrêtée; les nouveaux champs et la table de suivi restent dans SQLite.

## Contrôles
`node --test tests/deezer-import-job.test.mjs tests/library.test.mjs` : API HTTP locale réelle, fournisseurs Deezer/MusicBrainz simulés; sélection, pagination, prévisualisation sans écriture catalogue, reprise après redémarrage, ordre, vérification ISRC, ressources partagées, classification et édition, actualisation additive, limite de réseau, candidats des jeux, annulation et non-régression de la bibliothèque existante.
`npm run build` : construction du bundle local et du bundle autonome, sans déploiement.
L'accès à une playlist publique Deezer depuis l'environnement de développement a renvoyé un refus HTTP; l'import réel réseau reste à essayer sur Batocera. Chromium local n'a pas démarré (exécutable manquant). Tests d'interface dans un vrai navigateur, lecture audio réelle et installation Batocera restent donc à effectuer.
