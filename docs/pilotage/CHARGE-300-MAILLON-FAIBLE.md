# Maillon faible — charge locale à 300 joueurs

Les essais partent de la révision `2a571a1` de `show-experience`. Le serveur Node local utilise SQLite temporaire. Deux connexions WebSocket représentent la régie et la TV. Les 300 connexions joueur et le serveur tournent dans le même processus Linux.

Le scénario joue six manches avec le barème moderne, puis une dernière manche après élimination. Il vérifie la sécurisation de 80 points après la première manche, la concordance des compteurs régie et TV, les 300 votes individuels et le retour du choix privé après reconnexion. La dernière manche confirme qu’un joueur éliminé peut répondre et que ses points hors compétition restent séparés de son score dans l’archive. Les deux rafales de 30 reconnexions pendant les réponses vérifient également le choix et l’échéance. Le chronométrage du vote va du début de l’envoi à la réception des 300 confirmations individuelles et des compteurs complets régie et TV.

```sh
DECLIC_LOAD_GAME=chain DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
```

Le test utilise des questions synthétiques. Le son physique et le Wi-Fi en salle restent à tester.

## Résultats

| Mesure | Avant | Après |
|---|---:|---:|
| Confirmations de réponse | 2 100 | 2 100 |
| Réponse p95 | 407,5 ms | 381 ms |
| Vote complet (300 votes) | 10 266,3 ms | 2 578,1 ms |
| Compteur de réponses complet TV, maximum | 432 ms | 412,4 ms |
| Reconnexions pendant les réponses, maximum | 60 · 471,8 ms | 60 · 417,6 ms |
| Erreurs / déconnexions inattendues | 0 / 0 | 0 / 0 |
| Pic mémoire serveur et simulateur | 898,8 Mio | 482,7 Mio |
| Messages reçus, toutes connexions | 647,3 Mio | 422,1 Mio |

Le serveur parcourt l’historique récent une fois par calcul des informations de vote. Chaque reçu privé reste individuel. Les mises à jour des compteurs régie et TV sont regroupées et le stockage local écrit les changements du vote sans recopier l’historique. La baisse mesurée sur la rafale complète est de 75 %. Le volume agrégé et le délai de 2,58 secondes restent des mesures locales du scénario.
