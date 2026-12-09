# Bingo musical — charge locale à 300 joueurs

Le scénario de charge utilise le Bingo QCM de `show-experience` à la révision `693aa53`. Il ouvre 300 connexions WebSocket joueur, la régie et la TV. Les 40 titres sont synthétiques. Le serveur local Node et ses clients sont dans le même processus, avec une base SQLite temporaire.

Le scénario exige 300 cartons de 16 cases, une confirmation par joueur à chaque tirage, la même révision pour la régie et la TV et exactement 150 bonnes réponses par tirage. Il vérifie chaque marquage sur le carton côté régie, y compris pour les joueurs qui ont donné une mauvaise réponse. Il vérifie les identifiants et l’échéance en cours lors des reconnexions, puis relit l’archive de la soirée. La collecte couvre les 40 tirages et la fin naturelle du Bingo.

```sh
DECLIC_LOAD_GAME=bingo DECLIC_LOAD_RECONNECTS=30 DECLIC_LOAD_PROGRESS=1 node scripts/check-local-load.mjs 300
```

Le test sollicite les messages du jeu et le stockage local. Les extraits ne sont pas diffusés. Il ne couvre ni le débit du Wi-Fi en salle, ni la fluidité du rendu sur 300 appareils, ni le serveur Batocera du créateur.

## Résultats

| Mesure | Valeur |
|---|---:|
| Réponses confirmées | 12 000 |
| Confirmation p50 / p95 / p99 | 411,1 / 1 110 / 1 415,5 ms |
| Confirmation maximale | 1 530 ms |
| Pire délai pour le compteur complet, TV / régie | 1 532,9 / 1 723,1 ms |
| Reconnexions récupérées, maximum | 390 · 4 397,8 ms |
| Erreurs / déconnexions inattendues | 0 / 0 |
| Pic mémoire serveur et simulateur | 1 175,5 Mio |
| Messages reçus, toutes connexions | 6 226,6 Mio |
| Clôture et relecture d’archive | 1 065 ms |
| Durée du scénario | 270,2 s |

Les 300 cartons ont atteint 16 cases cochées. L’archive relue après clôture contient les 300 participants et les 40 tirages. Le test ne mesure pas la relecture après redémarrage du serveur.

Le seuil de travail de 500 ms au p95, utilisé dans les essais du Blind test, est dépassé. La campagne établit la complétude, avec une latence à réduire avant validation de la cible. Dans cette révision, le retour immédiat du Bingo QCM renvoie un état de jeu complet au joueur qui vient de répondre, alors que le chemin compact est réservé au Blind test. La mesure ne répartit pas le trafic par type de message.
