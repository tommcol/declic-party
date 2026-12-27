# Navigation de la soirée — validation du 7 décembre 2026

- Retour depuis la régie : salon de la même soirée, sans commande au serveur ni modification de scores. Une manche active continue tant que l'animateur ne l'a pas mise en pause ; avertissement à l'écran.
- Salon : reprendre le jeu, consulter les résultats, choisir le prochain jeu après fin ou abandon, accéder aux invitations et au classement général.
- Terminer le jeu : résultats de la partie, pas de clôture de soirée. Retour au salon après résultats sans abandonner la partie terminée.
- Abandon : confirmation et retour au salon après état serveur. Clôture de la soirée entière : action explicitement nommée, confirmation existante conservée.
- Même navigation pour répétition et soirée réelle. Les règles et le stockage ne changent pas. Tests unitaires de navigation ajoutés ; essai navigateur et Batocera restant à effectuer.


## 27 décembre 2026 — Préparation et conduite de la soirée

- Choisir un jeu, lire ses règles puis choisir les playlists conserve son univers TV ; le QR d'inscription est affiché sur la TV, le code reste disponible en régie.
- Les panneaux de participation de l'animateur et Spectacle/cartoucheur sont repliables. La régie utilise la fenêtre réelle, sans réduire un plateau fixe ; commandes principales au même endroit et détails secondaires défilables si nécessaire. La TV reste en 1920 × 1080 Scale to Fit.
- Le mode individuel/équipes est mémorisé par jeu, individuel par défaut lorsque les deux sont possibles. La composition des équipes reste disponible pour un autre jeu, sans imposer le mode. En équipes : nombre, méthode, composition ; Tyrolien limité à 2–6. Répartition automatique équilibrée ou choix libre/manuel.
- La sélection des playlists ne lance plus de contrôle audio en arrière-plan. Les compteurs historiques sont identifiés comme tels ; le diagnostic de références est explicite. La préparation au lancement et le contrôle de lecture réel restent obligatoires ; contrôle de disponibilité réussi brièvement mis en cache et invalidé lors des changements du studio.
- Après « Question suivante », démarrage dès que l'extrait et la sortie audio sont prêts. En cas d'échec, conserver le chrono arrêté et les possibilités de réessai/remplacement. Votes, attaques, verdicts et commandes explicites de relance restent distincts.
- Les options karaoké ne sont proposées que dans les modes compatibles.
