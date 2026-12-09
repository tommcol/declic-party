# Frise musicale — charge locale à 300 joueurs

Les scénarios testent la Frise collective et individuelle sur `show-experience` à la révision `c41b752`. Ils utilisent 300 connexions WebSocket joueur, la régie et la TV. Les clients et le serveur Node tournent dans le même processus, en Linux x86-64, sur SQLite temporaire. Chaque partie comporte dix titres synthétiques, plus un titre repère. Les extraits ne sont pas diffusés.

Chaque manche reçoit 300 placements en rafale, dont 150 justes. Le test vérifie les confirmations et la confidentialité du résultat avant le verdict. Trois vagues de 30 reconnexions vérifient l’identité, l’heure de fin de la manche, la frise affichée et les positions proposées. En collectif, le verdict doit afficher le nouveau titre et les 300 placements. En individuel, la fin de jeu vérifie la frise et le bilan de chaque participant. La clôture est suivie d’une relecture de l’archive.

```sh
DECLIC_LOAD_GAME=timeline DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
DECLIC_LOAD_GAME=timeline DECLIC_LOAD_TIMELINE_MODE=individual DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
```

Le test mesure le serveur local et les échanges du jeu. Le rendu sur appareils physiques, la sortie audio et le réseau Wi-Fi en salle restent à valider.

## Résultats

| Mesure | Collectif | Individuel |
|---|---:|---:|
| Confirmations reçues | 3 000 | 3 000 |
| Confirmation p50 / p95 / p99 | 289 / 339,7 / 348,6 ms | 293,9 / 375,9 / 393,7 ms |
| Compteur complet TV, maximum | 359,3 ms | 403,8 ms |
| Reconnexions récupérées, maximum | 90 · 618,9 ms | 90 · 726,7 ms |
| Erreurs / déconnexions inattendues | 0 / 0 | 0 / 0 |
| Pic mémoire serveur et simulateur | 526,4 Mio | 481,1 Mio |
| Messages reçus, toutes connexions | 419 Mio | 419,8 Mio |
| Clôture et relecture d’archive | 200,6 ms | 157,7 ms |
