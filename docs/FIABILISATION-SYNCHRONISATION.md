# Synchronisation des réponses et charge locale

Les réponses restent validées, comptées et enregistrées par le serveur. Le téléphone du Blind test en QCM reçoit une confirmation qui contient la question, la révision et sa réponse personnelle. Le serveur conserve l’état complet pour les anciens clients, les changements de phase et les reconnexions. Le téléphone vérifie l’identité de la question avant d’appliquer la confirmation. La régie et la TV continuent de recevoir le même état regroupé.

Sur Node, les actions du joueur sont horodatées dès leur réception par le serveur. Le temps passé dans la file de traitement ne pénalise plus la rapidité et l’heure du téléphone ne peut pas modifier le résultat. La limite de messages est remise à zéro chaque seconde. Lorsqu’un joueur désigné pour le STOP se déconnecte, la régie reçoit directement l’arrêt, sans réaffichage d’un état antérieur.

## Références étudiées

| Projet | Approche et décision |
| --- | --- |
| [Quizz](https://github.com/Lawndlwd/quizz/tree/c3e013e) | MIT pour le code. Le simulateur utilise les vrais clients Socket.IO et mesure les délais d’inscription et de réponse. Ses messages de jeu ciblés et ses percentiles servent de référence pour la mesure, avec les WebSocket et les scripts existants de Déclic Party. |
| [Hoot](https://github.com/PriteshKiri/hoot/tree/b4b8a44) | Le code consulté s’appuie sur Broadcast et Presence de Supabase. Dépendances Next.js et Supabase, aucun fichier de licence trouvé à cette révision. Inspiration pour la réalisation et les statistiques, aucun code repris. |
| [Intro Quiz](https://github.com/colfin22/intro-quiz/tree/e451a0e) | MIT. Les tests qualité classent les suspects en s’appuyant sur des mesures de réussite. Cette méthode concerne le chantier audio et catalogue. |
| [Crashtune](https://github.com/Grimbrok/crashtune/tree/9a09112) | Licence PolyForm Noncommercial. Le serveur Socket.IO conserve l’heure de départ et le temps de pause. Cette approche conforte l’usage d’un temps serveur, sans reprise de code. |

## Vérifications

- 132 tests Node.js 24 réussis. Le parcours WebSocket vérifie la confirmation personnelle, le refus d’un doublon, la compatibilité avec les anciens clients, la persistance après redémarrage et les résultats d’équipe.
- Chromium vérifie la confirmation du Blind test, son maintien après rechargement du téléphone et la révélation. Le navigateur vérifie aussi l’arrêt d’une roulette à la déconnexion.
- Deux essais de trois manches à 300 joueurs simulés sur Linux ont confirmé 900 réponses chacun, sans réponse perdue, erreur ou déconnexion inattendue. Le trafic WebSocket est passé de 155 à 131,1 Mio, et le pic mémoire du processus qui héberge le serveur et les clients de 389 à 330 Mio. Le p95 de confirmation passe de 1 019 à 1 059 ms sur ces essais. Une baisse de latence n’est pas établie. Batocera, le Wi-Fi et les tests prolongés restent à vérifier.

Retour arrière. Utiliser `git revert` sur le commit du lot. Aucune migration SQLite.
