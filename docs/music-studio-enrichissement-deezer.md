# Music Studio — Chantier 06 : enrichissement par lien Deezer

## Utilisation
1. Ouvrir une fiche musicale depuis la bibliothèque ou Vérifications musicales.
2. Dans Identité, coller l'adresse publique du titre Deezer (ou son lien court).
3. Cliquer sur **Rechercher et compléter**. Les données actuelles et proposées sont comparées, même sans extrait.
4. Écouter l'extrait, observer la pochette et cocher les champs désirés. Les valeurs existantes ne sont pas remplacées par défaut. Les avertissements de version et données protégées exigent une confirmation explicite.
5. Enregistrer la sélection ; en correction en série, **Enregistrer et passer au suivant** actualise les compteurs et passe les anomalies déjà résolues. **Passer** ne modifie pas la fiche.
6. L'onglet Vérifications & historique permet de restaurer la dernière modification.

Un résultat mémorisé ne déclenche pas d'appel fournisseur. **Relancer la recherche** force une nouvelle tentative, y compris si le service a échoué. Les résultats, la provenance, la date de vérification et les états de chaque information sont persistés dans SQLite, distinctement des corrections. Une recherche ne modifie pas le catalogue avant confirmation.

## Données et protections
- Réutilisation du client public Deezer et des métadonnées d'album du chantier 05. Redirections HTTPS limitées aux hôtes Deezer autorisés ; lien d'album ou playlist refusé.
- Titre, interprète, album, artiste d'album, année/date de l'édition, type de parution, durée, ISRC, genres, pochette, version signalée et identifiant/extrait.
- Première parution de l'enregistrement recherchée dans MusicBrainz par ISRC et crédits exacts, uniquement proposée comme année originale si aucune version alternative n'est signalée. Ne pas confondre avec l'année de composition ou d'une autre interprétation. L'année reste inconnue en l'absence de preuve.
- Enregistrement dans la correction locale existante, révision contrôlée, historique et restauration. Le MP3 local reste prioritaire. Un extrait existant n'est pas remplacé par une absence de nouvel extrait. Les références Deezer et ISRC déjà utilisées par une autre fiche bloquent l'association.
- Réutilisation du regroupement d'édition du chantier 04 : couverture propagée uniquement pour l'identifiant d'album Deezer exact, quand l'association d'édition est certaine et sans autre pochette existante ; les liaisons manuelles de ressources et éditions MusicBrainz sont conservées. La restauration retire aussi la propagation issue de cette correction.
- Le serveur ne télécharge pas de fichier musical intégral. Aucun secret, service payant ni changement de déploiement Cloudflare n'est nécessaire. Les fonctions sont limitées au serveur Node local et désactivées en soirée.

## Vérification
- tests/deezer-enrichment.test.mjs : appels fournisseur simulés ; vraie base SQLite, routes et logique réelles : adresse invalide/playlist, raccourcis, introuvable, échec temporaire, recherche explicite, cache après réouverture, données sélectionnées, MP3 prioritaire, extrait absent, version différente, doublon, protection, propagation, restauration et verrou soirée.
- tests/music-studio-ui.test.mjs : cinq tests de non-régression des contrôles Music Studio.
- Syntaxe des modules modifiés et assemblage/import du Worker local sans assets dans l'environnement de travail. Le build complet avec tous les médias et les tests HTTP sur l'installation Batocera restent à effectuer.
- L'accès effectif à Deezer, la disponibilité géographique des extraits et le rendu navigateur doivent être vérifiés sur l'installation réelle. Les marqueurs textuels et ISRC permettent de signaler un risque, mais ne constituent pas une identification acoustique certaine ; la validation humaine reste nécessaire.
