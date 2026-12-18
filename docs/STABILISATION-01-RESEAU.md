# Chantier 01 — Communications temps réel

Branche : `show-experience`. Cible : serveur Node local et réseau Wi-Fi d'une soirée, jusqu'à 300 participants. Aucun changement de format SQLite, des fichiers audio ni des règles des jeux.

## Protocole et connexion

- Le navigateur n'effectue plus de synchronisation complète sur minuterie de 25 secondes. Il envoie un heartbeat léger `ping:<nonce>` entre 18 et 30 secondes (avec dispersion). Le serveur Node répond immédiatement, sans lecture SQLite ni passage dans la file de traitement des manches. L'ancien ping/pong reste compatible.
- Le serveur local émet aussi des trames WebSocket natives toutes les 30 secondes, afin de libérer les connexions devenues injoignables, même si le JavaScript du téléphone est en veille. Une connexion dont la file de sortie dépasse 4 Mio est fermée plutôt que de laisser la mémoire croître.
- Instabilité affichée après 5 secondes d'attente ; reconnexion après 15 secondes sans réponse ni activité récente. La reprise utilise un délai exponentiel à jitter (1–2 s au premier essai, plafond 30 s). Une connexion stable durant 30 s ramène le délai au minimum. La reprise de visibilité et le retour en ligne sondent la connexion.
- L'horloge de manche reste imposée par le serveur. Les réponses aux heartbeats comportent son heure et permettent de compenser la moitié de la latence aller-retour ; les échantillons de plus de 3 s sont ignorés.
- Le jeton d'inscription existant reprend la même identité et la même équipe. Une seconde connexion avec le même jeton rend obsolète la première. La réponse est validée côté serveur avec l'identifiant de manche ; un identifiant de requête optionnel empêche qu'une même tentative rejouée soit comptée deux fois, y compris après reconnexion (8 derniers identifiants par joueur et par manche).
- Les appareils anciens gardent les instantanés complets. Les nouveaux smartphones négocient `deltaState` ; chaque état a alors une séquence privée par connexion, non confondue avec la révision globale du jeu. Un delta contient uniquement les champs modifiés ou supprimés, et indique sa base exacte. Un doublon ou un état antérieur est ignoré ; une base manquante entraîne une demande d'état intégral. Les caches sont bornés et une nouvelle connexion reçoit toujours un instantané complet.
- Les confirmations compactes déjà présentes sont étendues à la Frise et au Maillon faible QCM ; le Dernier survivant et le Tyrolien alpin conservent leurs mécanismes. Les joueurs disposent toujours de leur historique personnel ; l'indexation des résultats évite de refiltrer chaque résultat de chaque manche pour chaque smartphone d'une même diffusion.
- Une confirmation non reçue peut déclencher une synchronisation complète ciblée. Le serveur ne retransmet pas automatiquement une réponse incertaine et reste l'autorité sur les points.

## Diagnostic

La régie affiche les présents, absents, reconnexions, écrans TV et incidents observés. Côté Node, `createLocalServer(...).networkDiagnostics()` expose par salon : connexions, messages, octets utiles (hors en-têtes WebSocket), snapshots complets, deltas, heartbeats, reconnexions, erreurs, tailles maximales de la file de travail et du tampon de sortie, temps cumulé de traitement. Les compteurs sont en mémoire et ne survivent pas au redémarrage du serveur ni à la libération de l'acteur.

## Tests

- `npm test` : suite de non-régression du moteur et du serveur SQLite, dont les tests de reprise après arrêt.
- `node --test tests/realtime.test.mjs` : jitter, horloge et chaîne différentielle (doublon, désordre, base manquante).
- `node tests/realtime-load.mjs` : test de vrais WebSockets Node sur loopback à 10, 50, 100, 200 et 300 joueurs, avec régie et TV. Comparaison d'une vague de heartbeats avec une vague de demandes explicites `sync-state` sur le même état du salon ; pas une mesure de débit Wi-Fi ni une comparaison globale de CPU avant/après.

Mesure du 18 décembre 2026 (Node 24.24.0 dans l'environnement de développement) :

| Joueurs | Réponses heartbeat (octets) | Réponses état complet (octets) |
| ---: | ---: | ---: |
| 10 | 220 | 20 950 |
| 50 | 1 100 | 296 250 |
| 100 | 2 200 | 1 071 600 |
| 200 | 4 400 | 4 079 200 |
| 300 | 6 600 | 9 019 800 |

Au dernier palier : aucun snapshot provoqué par le heartbeat ; 300 reconnexions récupèrent leurs identifiants, avatar, état et échéance de manche ; la réponse persistée n'est pas rejouée, une ancienne question est refusée, et une répétition de requête texte après reconnexion ne consomme pas de tentative supplémentaire. Les deltas ont été reçus par les 300 joueurs. Une vague de 300 réponses QCM correctes a été traitée en 940 ms sur le serveur de test (341 906 octets utiles envoyés, 300 confirmations différentielles et 2 instantanés observateurs). Les 300 réponses, identités et affectations d'équipe ont été retrouvées après reconnexion ; la révélation comptabilise une seule tentative pour chacun.

Limites : le navigateur Chromium local était incomplet ; son téléchargement Playwright a échoué. Les tests navigateur automatisés existants sont exécutables par la CI GitHub. Les essais physiques sur Batocera (Node 22, vieux processeur, Wi-Fi réel et téléphones mis en veille) restent à réaliser. Le test de charge ne constitue pas une garantie de capacité sur un point d'accès physique.
