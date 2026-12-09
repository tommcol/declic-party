# La bonne pochette et Les reprises — charge locale à 300 joueurs

Les scénarios utilisent le serveur Node local de `show-experience` à la révision `216229a`, avec SQLite temporaire. Chaque jeu réunit 300 joueurs simulés, une régie et une TV sur des connexions WebSocket distinctes. Les clients et le serveur tournent dans le même processus Linux. Les questions et les références d’images sont des données de test. La diffusion musicale et le chargement des images sont hors de cet essai.

Sur chacune des dix manches, 300 réponses sont envoyées en rafale, dont 150 justes. Le scénario vérifie l’accusé de réception et le choix personnel dans la réponse du serveur, la confidentialité de la solution pour les joueurs et la TV pendant la manche, ainsi que l’accord entre les compteurs régie et TV. Les trois rafales de 30 reconnexions interviennent après les réponses. Le serveur doit restituer l’identité, le choix et la même échéance, sans divulguer la solution. Le verdict TV et l’archive doivent conserver les résultats attendus.

```sh
DECLIC_LOAD_GAME=covers DECLIC_LOAD_ROUNDS=10 DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
DECLIC_LOAD_GAME=coversQuiz DECLIC_LOAD_ROUNDS=10 DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
```

Le réseau Wi-Fi en salle, le rendu des pochettes, les extraits et la sortie audio sur téléviseur restent à vérifier sur matériel réel.

## Résultats

| Mesure | La bonne pochette | Les reprises |
|---|---:|---:|
| Confirmations reçues | 3 000 | 3 000 |
| Confirmation p50 / p95 / p99 | 333,6 / 466,7 / 483,7 ms | 335,1 / 397,8 / 407,9 ms |
| Compteur complet TV, maximum | 498,2 ms | 418,4 ms |
| Reconnexions récupérées, maximum | 90 · 650,6 ms | 90 · 650,3 ms |
| Erreurs / déconnexions inattendues | 0 / 0 | 0 / 0 |
| Pic mémoire serveur et simulateur | 483,1 Mio | 439 Mio |
| Messages reçus, toutes connexions | 523,7 Mio | 525,8 Mio |
| Clôture et relecture d’archive | 181 ms | 171,1 ms |

Les deux jeux respectent le seuil de 500 ms au 95e centile des confirmations dans cet environnement. Le volume reçu est la somme sur l’ensemble des connexions et inclut les états complets renvoyés aux joueurs. Les chiffres de mémoire incluent aussi le simulateur.

Cinq des huit jeux actifs ont désormais fait l’objet d’un essai de charge à 300 joueurs. Maillon faible, Dernier survivant et Tyrolien restent à mesurer.
