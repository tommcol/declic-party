# Tyrolien — charge locale à 300 joueurs

Le scénario utilise le serveur Node local de `show-experience` à la révision `1fd3496`, avec SQLite temporaire. La régie, la TV et les 300 joueurs simulés utilisent des connexions WebSocket distinctes. Les clients et le serveur tournent dans le même processus Linux.

Deux équipes jouent sept manches à six paliers, avec bonus désactivés et questions synthétiques. Le scénario vérifie la réception des réponses, le choix privé, le même palier et la même échéance après deux rafales de 30 reconnexions, le déplacement de l’équipe en difficulté à chaque verdict, sa chute et le résultat dans l’archive. La mesure de synchronisation compare les messages régie et TV à la même révision quand les 300 réponses sont reçues.

```sh
DECLIC_LOAD_GAME=tyrolien DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
```

Le test désactive les délais de mise en scène. Il ne couvre ni le vote d’attaque sous charge, ni le rendu et le son à la télévision, ni le Wi-Fi en salle.

## Résultats

| Mesure | États complets | Accusés compacts |
|---|---:|---:|
| Confirmations reçues | 2 100 | 2 100 |
| Confirmation p50 / p95 / p99 | 517,8 / 591,1 / 611,1 ms | 363,4 / 406,5 / 408,1 ms |
| Compteur complet TV, maximum | 552,5 ms | 401,2 ms |
| Reconnexions récupérées, maximum | 60 · 454,3 ms | 60 · 455,5 ms |
| Erreurs / déconnexions inattendues | 0 / 0 | 0 / 0 |
| Pic mémoire serveur et simulateur | 465,1 Mio | 440,7 Mio |
| Messages reçus, toutes connexions | 388,2 Mio | 305,7 Mio |
| Clôture et relecture d’archive | 261,9 ms | 232,8 ms |

Après réutilisation de l’accusé compact, le 95e centile est inférieur à l’objectif local de 500 ms. L’animateur-joueur et les anciens clients continuent de recevoir l’état complet. La mémoire et le trafic agrègent le serveur et les connexions simulées.

Les huit jeux actifs ont désormais fait l’objet d’un essai local à 300 joueurs. Chaque rapport précise les mécaniques couvertes et les conditions du test.
