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

## Vote d’attaque à 300 joueurs

Un second scénario lancé depuis la révision `03ed785` répartit 300 connexions dans trois équipes. L’équipe bénéficiaire gagne quatre manches de suite et ses 100 membres votent en rafale pour l’équipe intermédiaire. Les deux autres équipes n’ont aucun droit de vote. Le scénario vérifie le rejet d’un vote extérieur et d’un second vote après reconnexion, le décompte à la même révision pour la régie et la TV, le respect de l’échéance et le palier supplémentaire de la seule équipe ciblée. La régie arrête la partie après l’attaque et l’archive est relue. Les délais de mise en scène sont désactivés. Le délai normal de dix secondes réservé aux votes est conservé.

```sh
DECLIC_LOAD_GAME=tyrolien DECLIC_LOAD_ALPINE_ATTACK=1 DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
```

| Mesure | Avant | Après |
|---|---:|---:|
| Confirmations de réponse | 1 200 | 1 200 |
| Confirmation de réponse p95 | 380,6 ms | 447,2 ms |
| Vote complet (100 confirmations et deux compteurs) | 1 727,3 ms | 619,1 ms |
| Reconnexions récupérées pendant les réponses | 30 | 30 |
| Erreurs / déconnexions inattendues | 0 / 0 | 0 / 0 |
| Pic mémoire serveur et simulateur | 616,4 Mio | 496,2 Mio |
| Messages reçus, toutes connexions | 282,9 Mio | 225,8 Mio |

Les mises à jour régie et TV sont regroupées pendant la rafale. Chaque confirmation individuelle reste immédiate après l’enregistrement du vote. Le délai de vote complet baisse de 64 % dans ces essais. Le p95 des réponses varie entre les deux exécutions et reste sous les 500 ms. Le rendu de l’attaque sur téléviseur et le réseau Wi-Fi en salle restent à vérifier.
