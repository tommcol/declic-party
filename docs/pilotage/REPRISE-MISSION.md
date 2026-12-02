# Reprise de la mission

- Dépôt `tommcol/declic-party`, branche `show-experience`.
- Dernier commit de réalisation `f3dd9a0c20465a8310a3ca941e0dc0de2b2ee2b0`. Les commits de pilotage suivants sont visibles dans le journal Git.
- Dernières exigences traitées F03, F21, F35 et F48. Les écarts E01 à E07 ont des corrections et recettes automatisées. E08 reste soumis à validation utilisateur. Lot 2 : campagne automatisée terminée sur l’environnement de test. Validation physique et mesures par jeu sur Batocera ouvertes, avec protocole publié.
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
- Lot 3. La régie adapte sa consigne à la phase et au jeu. Les neuf univers passent les contrôles Chromium sur états injectés. Le parcours connecté régie, joueur et TV est réussi au Blind test. Les huit autres jeux passent la recette Chromium sur smartphone après rechargement en manche et après verdict. Les recettes humaines, d’accessibilité et sur matériel restent ouvertes. Voir RAPPORT-TESTS.md.
- Lot 4. Prototype complet des neuf idées dans docs/prototypes/lot-4.html. Participation après élimination intégrée au Dernier survivant et au Maillon faible. Huit décisions de mise en service restent ouvertes. Voir LOT-4.md.
- La branche historique contient toujours la tâche de synchronisation issue de main. Aucune fusion n’a été effectuée par cette mission.
- Dernière exigence traitée F35. Aperçu de diffusion nommé, navigation clavier et retour du focus vérifiés en navigateur. Quatre vues vérifiées par axe-core, avec éléments à contrôler visuellement. La recette humaine figure dans RAPPORT-TESTS.md. Reporter Batocera comme demandé.
- Pause, reprise et relance au clavier vérifiées au Blind test. Prochaine action logicielle. Vérifier les contrastes non conclusifs et étendre la recette clavier à la préparation et aux autres incidents de manche.
