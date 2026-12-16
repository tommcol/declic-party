# Music Studio — chantier 09 : correction en série

## Utilisation
Dans **Ma bibliothèque → À vérifier**, filtrer les anomalies, une playlist, un artiste ou un album. Pour une sélection personnalisée, cocher des titres. Le filtre « Chansons actives » permet de travailler même sans anomalie préalable. Cliquer sur **Correction en série** (uniquement les résultats filtrés ou cochés), puis **Reprendre une session** après fermeture.

La fiche réunit les crédits, l'année de la chanson, le genre, l'ISRC, la pochette/affiche, l'audio, les anomalies, les propositions Deezer et les actions de navigation. Les boutons Passer et À revoir plus tard mémorisent un statut distinct. Suivant et Précédent déplacent la position sans marquer les titres comme corrigés.

Les recherches d'extraits interrogent les versions aux crédits correspondants, puis le lien/candidat utilise l'enrichissement du chantier 06 avec écoute, sélection de champs, et confirmation des risques. Les identifiants identiques renforcent la confiance sans garantir l'édition ; les différences de version restent à vérifier. Les doublons sont comparables sans fusion automatique. Les vérifications manuelles demandent une source.

La recherche d'image, l'import depuis l'ordinateur, le lien HTTPS et la sélection d'une image existante réutilisent le service des ressources. Les éditions/œuvres confirmées permettent une correction commune avec la liste des titres concernés. Les pochettes individuelles manuelles restent prioritaires ; une ressource commune déjà validée ne peut pas être écrasée depuis cet écran. Une œuvre sans association confirmée doit d'abord être associée dans la fiche centrale.

Les lots de métadonnées/playlist sont limités à 30 titres par groupe (bloc courant de la file), avec aperçu, exclusion des champs protégés et confirmation. Pas d'année commune automatique. Pour une playlist, les playlists personnalisées/importées sont proposées. Le bilan compare les anomalies avant/après de la sélection ; les anomalies encore présentes restent visibles, même lorsque la fiche est passée ou à revoir.

## Technique et protection
API locale authentifiée /api/library/series ; session durable SQLite par propriétaire, file stable de 10 000 références au maximum. Déplacer le curseur ne déclenche pas de recherche externe. Révisions de session, fiche et ressource vérifiées avant modification. Écriture groupée et journal de session dans une transaction SQLite ; annulation refuse les conflits avec une modification ultérieure. Les corrections restent dans les tables existantes, le journal additionnel n'efface ni MP3 ni playlists. Remplacer une session conserve les corrections et leurs historiques centraux, mais remplace sa file de travail. Aucune modification Cloudflare. Aucun nouvel abonnement nécessaire.

## Contrôles effectués
- Construction locale et syntaxe JavaScript.
- Suite générale : 311 tests réussis, dont les tests initiaux du chantier 09.
- Tests ciblés finaux : 2 tests réussis (bilan de 6 000 références fictives et API SQLite : correction, progression, reprise, refus d'un lot périmé, protections, annulation, image partagée avec exception, vérification et enrichissement Deezer simulé).
- Le scénario navigateur Playwright a été préparé, mais Chromium ne démarre pas dans l'environnement : binaire absent. Le scénario UI n'est donc pas validé.
- Aucun test sur l'installation Batocera, aucune requête Deezer réelle ni téléchargement réel de médias pour cette recette.

## Retour arrière
Sauvegarder le dossier de données avant actualisation. Revenir au commit précédent avec Git si nécessaire. Les corrections enregistrées restent lisibles par les fonctions existantes ; la table de session additive n'est pas utilisée par la version précédente.
