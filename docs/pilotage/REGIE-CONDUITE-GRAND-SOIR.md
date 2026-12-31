# Grand Soir — régie de conduite

## Choisir son rôle et préparer le programme

Sur le serveur de soirée, « J’organise une soirée » ouvre la régie complète. Avec « J’anime et je participe », rejoindre la salle sur son téléphone puis sélectionner son pseudo. Le lancement attend cette désignation ou un retour explicite au rôle d’animateur uniquement. La conduite automatique masque aussi les réponses. Elle ne s’active plus à partir d’une ancienne préférence de jeu.

Le serveur d’essai, lorsqu’il est disponible, propose deux accès distincts. « Je joue seul » ouvre les choix de solo. « Je répète mon animation » donne accès aux figurants et aux commandes manuelles. Les données de ces essais restent séparées de la soirée.

La régie affiche la progression par étape. La sélection recense les extraits trouvés. Le contrôle audio vérifie les questions retenues et peut remplacer une piste indisponible. Le compteur repart à zéro à chaque étape. Le nombre de candidats vérifiés peut dépasser le nombre recherché. Pour une entrée chargée depuis Programme, la régie peut lire les références de la suivante pendant l’attente dans le salon du jeu. Cache temporaire limité à la même salle et à la même requête pendant une heure. Les vérifications audio sont maintenues au lancement.

En mode animateur, le bandeau reste au-dessus des commandes pendant la question, quel que soit l’onglet. Il rassemble le morceau et la réponse attendue, les résultats provisoires, le meilleur temps de réponse complète et une suggestion à dire au micro. Les enjeux varient selon le jeu (attaque, chute, duel, ligne de Bingo ou écart en tête). Les commandes et le suivi latéral restent disponibles. Les suggestions sont calculées localement. Le bandeau disparaît à la révélation et reste absent en conduite automatique ou quand l’animateur joue.

La régie en jeu utilise une surface 16:9 de 1440 × 810. Elle se met à l’échelle dans la fenêtre, sans réorganiser la conduite. Retour, Salon, Écran TV et Cartoucheur restent dans l’en-tête. Les six emplacements de conduite gardent leur position pendant la manche. Les commandes indisponibles sont grisées et « Pause » devient « Reprendre » au même endroit.

Le titre de jeu et le détail musical sont visibles en conduite manuelle. Le suivi latéral garde l’état de la manche, le chrono, les inscriptions, les connexions et le compteur de réponses à portée de vue. Les onglets gardent l’accès aux participants, aux détails du jeu, aux scores, aux suggestions micro, aux statistiques, à la TV et au son. Les panneaux détaillés peuvent défiler à l’intérieur de la console, la barre de conduite reste fixe.

Quand l’animateur joue, la même console affiche uniquement les informations autorisées en mode joueur. Les réponses et le détail de manche ne sont pas montés dans la console. L’ouverture des commandes de secours en automatique est préservée pendant les mises à jour.

## Recette

Chromium vérifie la disposition à 1280 × 720, 1024 × 768 et 1440 × 900, le changement de mode, l’ouverture du cartoucheur, la pause et la reprise, la reconnexion d’un figurant et la révélation. Ces parcours sont des répétitions locales, sans validation physique sur Batocera.

- [Conduite pendant la manche](captures/regie-conduite-manche.webp)
- [Mode animateur-joueur à l’accueil du jeu](captures/regie-conduite-joueur.webp)
