# Dernier survivant — charge locale à 300 joueurs

Le scénario utilise le serveur Node local de `show-experience` à la révision `0876c55`, avec SQLite temporaire. La régie, la TV et les 300 joueurs simulés utilisent des connexions WebSocket distinctes. Le serveur et le simulateur tournent dans le même processus Linux. Les questions sont synthétiques.

Chaque manche reçoit 300 réponses. La moitié des joueurs perd ses deux vies dès les deux premières manches, puis continue à répondre hors classement. Lors des deux dernières manches, un seul joueur conserve ses vies. Le scénario vérifie le verdict individuel, le compteur compétitif régie/TV, chaque perte de vie, le vainqueur et la séparation des points hors classement dans l’archive. Les trois rafales de reconnexions interviennent après l’envoi des réponses et vérifient le choix, l’échéance et, pour les joueurs éliminés, leur total hors classement.

```sh
DECLIC_LOAD_GAME=survival DECLIC_LOAD_ROUNDS=10 DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
```

L’essai de charge utilise des questions synthétiques et mesure les échanges réseau locaux. Le départage par vitesse, le rendu des animations, le son et le Wi-Fi en salle relèvent d’autres essais.

## Résultats

| Mesure | États complets | Accusés compacts |
|---|---:|---:|
| Confirmations reçues | 3 000 | 3 000 |
| Confirmation p50 / p95 / p99 | 494,9 / 825,5 / 959,1 ms | 183,9 / 296,7 / 299,7 ms |
| Compteur compétitif complet TV, maximum | 991 ms | 302,2 ms |
| Reconnexions récupérées, maximum | 90 · 728,7 ms | 90 · 655,6 ms |
| Erreurs / déconnexions inattendues | 0 / 0 | 0 / 0 |
| Pic mémoire serveur et simulateur | 647,9 Mio | 646,6 Mio |
| Messages reçus, toutes connexions | 1 556,9 Mio | 1 213,5 Mio |
| Clôture et relecture d’archive | 435 ms | 385,2 ms |

Le premier passage dépasse le seuil de 500 ms au 95e centile. Le second réutilise le message de confirmation compact pour les joueurs en lice et éliminés. Il ramène le 95e centile à 296,7 ms. Les clients qui ne déclarent pas prendre en charge ce message continuent à recevoir l’état complet. Le volume réseau reste important sur l’ensemble des connexions, notamment avec les états complets des transitions et les historiques. Le pic mémoire inclut le simulateur.

Six des huit jeux actifs ont désormais fait l’objet d’un essai de charge à 300 joueurs. Maillon faible et Tyrolien restent à mesurer.
