# Bingo à 300 joueurs — confirmation compacte

Pendant le tirage, le client compatible reçoit son choix enregistré et la révision du jeu via le message compact déjà utilisé par le Blind test. La solution, les points et le marquage complet du carton arrivent au verdict. Après reconnexion le client reçoit un état complet. Les clients sans prise en charge du message compact continuent à recevoir leur état complet.

Campagnes locales de 40 tirages, 300 connexions WebSocket joueur, 390 reconnexions provoquées, une régie et une TV. L’environnement d’exécution reste de même type (Linux x86-64, Node 24, SQLite local) entre les deux campagnes. Les deux relevés sont issus d’exécutions distinctes.

| Mesure | Version de décembre, retour complet | Retour compact |
|---|---:|---:|
| Confirmations reçues | 12 000 | 12 000 |
| Latence p95 de confirmation | 1 110 ms | 286,1 ms |
| Latence p99 de confirmation | 1 415,5 ms | 295,7 ms |
| Pire délai pour le compteur complet TV | 1 532,9 ms | 299,3 ms |
| Temps maximum de reconnexion | 4 397,8 ms | 4 190 ms |
| Pic mémoire serveur et simulateur | 1 175,5 Mio | 1 210,1 Mio |
| Messages reçus, toutes connexions | 6 226,6 Mio | 4 964,8 Mio |
| Durée du scénario | 270,2 s | 254,6 s |

Les 40 tirages sont archivés et les 300 cartons ont atteint 16 cases cochées. Aucun incident WebSocket imprévu. Le rendu sur appareils physiques, le Wi-Fi et l’écoute des extraits ne font pas partie de cette mesure.

```sh
DECLIC_LOAD_GAME=bingo DECLIC_LOAD_RECONNECTS=30 DECLIC_LOAD_PROGRESS=1 node scripts/check-local-load.mjs 300
```

Utiliser `DECLIC_LOAD_LEGACY=1` pour exercer le retour complet. Consulter le [rapport initial](CHARGE-300-BINGO.md).

La cible de 500 ms au p95 est atteinte dans la campagne locale. Le trafic reçu cumulé baisse d’environ 20 %, tandis que le pic de mémoire cumulé du serveur et du simulateur reste du même ordre. Les reconnexions groupées peuvent encore prendre jusqu’à 4,19 s. Une optimisation de la diffusion des états de manche pourrait traiter la charge restante.
