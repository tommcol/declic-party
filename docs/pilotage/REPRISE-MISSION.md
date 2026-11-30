# Reprise de la mission

- Dépôt `tommcol/declic-party`, branche `show-experience`.
- Dernier commit de réalisation `345c87d69e3c21fe7f6e6a5b6f3fadb181141bab`. Les commits de pilotage suivants sont visibles dans le journal Git.
- Dernières exigences traitées F44, F33 et F47. Les écarts E01 à E07 ont des corrections et recettes automatisées. E08 reste soumis à validation utilisateur. Lot 2 en cours de recette, avec vérification du canvas TV utile au lot 3.
- Reprendre par la recette F44. Vérifier les scénarios spécifiques non joués de bout en bout : arrêt sur première ligne du Bingo via la régie. Utiliser [le protocole de répétition](../LABORATOIRE-REPETITION.md) et conserver une trace navigateur/serveur par cas.
- La reprise de répétition restaure les figurants et les réponses au redémarrage, validée via WebSocket sur un Blind test mis en pause.
- Les figurants peuvent voter au Maillon faible et au Tyrolien. La recette serveur couvre les droits de vote, le dépouillement et son effet sur la partie.
- Écoute progressive du Blind test vérifiée avec figurants. Une réponse fausse au premier extrait peut être corrigée au deuxième et les points déjà acquis restent identiques.
- Le joker double du Blind test et les seize tirages du Bingo ont été vérifiés sur le serveur local. La couverture des métadonnées est mesurée. La fiabilité des versions et la disponibilité générale du fournisseur restent à vérifier.
- Pause sous rafale vérifiée via WebSocket. Huit envois pendant la pause sont refusés. Le chrono et la réponse acquise sont conservés. À la reprise, un autre joueur répond une fois et les deux réponses sont comptées au verdict.
- P0 ouverts. Couverture des métadonnées, extraits fournisseur, incidents de tous les jeux, Wi-Fi physique et endurance, restauration réelle et protection de branche Actions.
- Matériel. Suivre la [mise à jour et le retour arrière Batocera](../../BATOCERA-VALIDATION.md). Lancer une soirée de répétition avec la régie, la TV, Android et iPhone. Tester une coupure réseau, un remplacement audio, un arrêt puis une reprise et la restauration d’une copie.
- Lot 3. Les animations de verdict et le format TV ont passé la recette Chromium. Reste à passer jeu par jeu de l’entrée au podium, évaluer les commandes de régie sur sa résolution réelle et les confirmations personnalisées sur smartphone.
- Lot 4. Examiner les innovations facultatives après les critères réalisables des lots précédents. Garder l’activation des changements P2 pour la validation utilisateur.
- La branche historique contient toujours la tâche de synchronisation issue de main. Aucune fusion n’a été effectuée par cette mission.
