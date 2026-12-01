# Reprise de la mission

- Dépôt `tommcol/declic-party`, branche `show-experience`.
- Dernier commit de réalisation `24c9f353c1e3753185126e6280a4b22eb10c09e7`. Les commits de pilotage suivants sont visibles dans le journal Git.
- Dernières exigences traitées F44, F33 et F47. Les écarts E01 à E07 ont des corrections et recettes automatisées. E08 reste soumis à validation utilisateur. Lot 2 : campagne automatisée terminée sur l’environnement de test. Validation physique et mesures par jeu sur Batocera ouvertes, avec protocole publié.
- Arrêt du Bingo à la première ligne vérifié dans Chromium. La régie propose deux actions distinctes, victoire à la première ligne ou fin générale du jeu.
- F19. L’annulation est disponible au Blind test, aux Pochettes, aux Reprises, au Cinéma musical et à la Frise, garde les scores des manches validées et archive l’incident. La relance avant révélation est testée côté serveur pour les manches sans buzzer. La relance du Blind test est également validée depuis la régie sous Chromium (6c1bc058). Le remplacement par un autre extrait et l’essai sur Batocera restent ouverts.
- La reprise de répétition restaure les figurants et les réponses au redémarrage, validée via WebSocket sur un Blind test mis en pause.
- Les figurants peuvent voter au Maillon faible et au Tyrolien. La recette serveur couvre les droits de vote, le dépouillement et son effet sur la partie.
- Écoute progressive du Blind test vérifiée avec figurants. Une réponse fausse au premier extrait peut être corrigée au deuxième et les points déjà acquis restent identiques.
- Le joker double du Blind test et les seize tirages du Bingo ont été vérifiés sur le serveur local. La couverture des métadonnées est mesurée. La fiabilité des versions et la disponibilité générale du fournisseur restent à vérifier.
- Pause sous rafale vérifiée via WebSocket. Huit envois pendant la pause sont refusés. Le chrono et la réponse acquise sont conservés. À la reprise, un autre joueur répond une fois et les deux réponses sont comptées au verdict.
- Recette lot 2 : 145 tests Node, huit scénarios Chromium et huit paliers simulés. À 300 figurants, 4 500 confirmations sur 15 manches, p95 de 233 ms, TV à 243,5 ms au maximum.
- P0 ouverts. Couverture des métadonnées, extraits fournisseur, incidents de tous les jeux, Wi-Fi physique et endurance, restauration réelle et protection de branche Actions.
- Matériel. Suivre la [mise à jour et le retour arrière Batocera](../../BATOCERA-VALIDATION.md). Lancer une soirée de répétition avec la régie, la TV, Android et iPhone. Tester une coupure réseau, un remplacement audio, un arrêt puis une reprise et la restauration d’une copie.
- Lot 3 démarré. La régie indique la prochaine action et l’assistant propose une phrase de pause. Recette Chromium au Blind test réussie. Les animations de verdict et le format TV ont passé la recette Chromium. Reste à passer jeu par jeu de l’entrée au podium, évaluer les commandes de régie sur sa résolution réelle et les confirmations personnalisées sur smartphone.
- Lot 4. Examiner les innovations facultatives après les critères réalisables des lots précédents. Garder l’activation des changements P2 pour la validation utilisateur.
- La branche historique contient toujours la tâche de synchronisation issue de main. Aucune fusion n’a été effectuée par cette mission.
