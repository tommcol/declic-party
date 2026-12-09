# Grand Soir — campagne locale de charge à 300 joueurs

Essais du 9 décembre 2026 sur la version `5437767` de `show-experience`, en environnement Linux x86-64, Node 24.22.3 et stockage SQLite temporaire. Chaque scénario a créé une soirée isolée avec 300 connexions WebSocket joueur, une régie et un écran TV. Les clients et le serveur tournent sur le même processus Node. Les questions du Blind test sont synthétiques et aucune piste audio n'est diffusée.

Les 300 réponses sont envoyées en rafale à chaque manche. Le test exige une confirmation par joueur, un verdict sans doublon avec 150 bonnes réponses, ainsi que la même révision pour la régie et la TV. Les rafales de reconnexions vérifient que chaque joueur récupère son identifiant et l'heure de fin de la manche en cours. Le scénario étendu clôture la soirée puis relit son archive afin de contrôler les participants, le nombre de manches et les bonnes réponses.

| Mesure | 15 manches, reconnexions isolées | 3 manches, 30 reconnexions simultanées | 21 manches, 7 rafales de 30 reconnexions |
|---|---:|---:| ---: |
| Confirmations reçues | 4 500 / 4 500 | 900 / 900 | 6 300 / 6 300 |
| Confirmation p50 / p95 / p99 | 201,8 / 285,4 / 290,1 ms | 193,3 / 219,6 / 220,4 ms | 205,3 / 249,3 / 273,5 ms |
| Confirmation maximale | 291,2 ms | 220,6 ms | 274,9 ms |
| Suivi complet des réponses, maximum TV / régie | 295,9 / 294,5 ms | 221,6 / 221,4 ms | 277,0 / 276,3 ms |
| Départ / verdict TV, maximum | 176,1 / 196,0 ms | 78,7 / 125,0 ms | 190,3 / 223,9 ms |
| Reconnexions récupérées, maximum | 5 · 31,8 ms | 30 · 202,4 ms | 210 · 1 531,9 ms |
| Erreurs / déconnexions inattendues | 0 / 0 | 0 / 0 | 0 / 0 |
| Pic mémoire serveur et simulateur | 450,4 Mio | 403,8 Mio | 580,4 Mio |
| Temps CPU serveur et simulateur | 15,7 s | 2,6 s | 29,5 s |
| Messages reçus, toutes connexions | 595,9 Mio | 133,1 Mio | 896,4 Mio |
| Clôture et relecture d’archive | — | 142,5 ms | 240,7 ms |
| Durée, première manche à fin de jeu | 74,7 s | 13,6 s | 111,3 s |

Le seuil proposé de 500 ms au p95 pour les confirmations est respecté dans les trois exercices. Le dernier exercice relève un pic cumulé de 580,4 Mio et un délai de récupération maximal de 1,53 s lors des rafales. La relecture a retrouvé les 21 manches. La persistance après redémarrage n’a pas été mesurée dans cet essai. Le modèle local ne mesure ni le Wi-Fi, ni la fluidité du rendu, ni la sortie sonore, ni les performances du serveur sur la tour Batocera. Ces mesures concernent le Blind test.

## Reproduire sur une copie de test

```sh
node scripts/check-local-load.mjs 300
DECLIC_LOAD_ROUNDS=3 DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
DECLIC_LOAD_ROUNDS=21 DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
```

Le script démarre son propre serveur sur un port local temporaire et supprime ses données de test en fin d'exécution. Les résultats s’affichent en JSON. Le paramètre de reconnexions indique combien de joueurs reconnecter en parallèle toutes les trois manches.
