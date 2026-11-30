# Journal des décisions

| Date | Décision | Motif et conséquence |
|---|---|---|
| 30 novembre 2026 | Travailler sur show-experience à partir de e87812e9 | La comparaison Git confirme 79 commits d’avance et zéro retard. main est à 1d88691e. Une automatisation héritée sur main peut fusionner de futurs changements vers show-experience. Toute intervention sur celle-ci implique main et reste ouverte. |
| 30 novembre 2026 | Attendre le départ de la régie après préparation de l’extrait du Tyrolien | Un enchaînement automatique prépare la question suivante. Le chrono attend le signal pour la question courante. En régie, l’animateur peut réessayer ou passer l’extrait. |
| 30 novembre 2026 | Conserver les manches anciennes dans la partie persistée | Le flux en direct reste limité à 20 manches. SQLite conserve les détails plus anciens et la régie reçoit les agrégats à la fin. |
| 30 novembre 2026 | Enregistrer une annulation comme un mouvement motivé | La correction initiale reste traçable et sa compensation ne peut être appliquée qu’une fois. Le barème et l’éligibilité de la soirée suivent le moteur existant. |
| 30 novembre 2026 | Compiler la version locale dans GitHub Actions | La recette cible Node 22 et SQLite. Le workflow n’effectue aucun déploiement. |
