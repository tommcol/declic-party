# Chantier 05 — maintenance et qualité

## Réalisations

- Extraction de `local/http.mjs` : validation de la cible HTTP, adaptateur Request Node et analyse commune des plages HTTP statiques/karaoké. Les valeurs hors bornes sûres sont refusées.
- Réutilisation du lecteur borné binaire dans le lecteur texte des API. Aucune modification du calcul des points, des jeux, des données musicales ou des formats SQLite.
- Une connexion WebSocket ne peut plus accumuler plus de 24 commandes non terminées dans la file partagée du salon ; les heartbeats légers gardent leur circuit rapide. Les limites de rôle, d'origine et de taille précédentes sont conservées.
- Journal RAM borné à 120 événements, avec catégories prédéfinies et décompte des répétitions. Télécharger le rapport JSON depuis le panneau prévol de la régie autorisée. Aucune conservation des messages bruts ou des identifiants. Le rapport est un diagnostic de la session serveur, et non une trace exhaustive des navigateurs distants.
- `ws` 8.21.0 → 8.23.4 : correction du risque d'épuisement mémoire lié aux réponses pong automatiques (GHSA-37g9-w4hg-h9qr). Audit des dépendances de production : 0 vulnérabilité connue. L'audit incluant les outils de développement signale toujours la chaîne Wrangler/Miniflare (3 alertes élevées en cascade, même dépendance) : non installée par `npm ci --omit=dev`. Aucun changement à Wrangler ni à Cloudflare.
- Nettoyage : retrait de la vieille page solo `public/solo.html` et de son script `public/solo.js`, déjà absents du manifeste public et non référencés par les modes actifs ; redirection de l'ancienne URL préservée. Le moteur historique et ses tests restent conservés. Les prototypes, images et données musicales restent intacts.
- [Architecture centrale](ARCHITECTURE.md), [AGENTS.md](../AGENTS.md), commande `npm run check` et audit de production ajoutés à la CI.
- Les scénarios Chromium Music Studio et répétition utilisent désormais les vrais parcours (volets avancés et trois étapes de préparation). La vérification de 6 000 chansons distingue les 12 pages de catalogue des deux API compactes d'état et de file ; les assertions fonctionnelles de leurs parcours sont conservées.

## Contrôles effectués le 19 décembre 2026

| Contrôle | Résultat observé |
|---|---|
| Node 22.24.0 : `scripts/check-quality.mjs` | 226 fichiers syntaxiquement valides, compilation et import réussis, **399/399 tests** réussis. |
| Node 24 : commande globale intermédiaire | 398/398 tests réussis, avant ajout du dernier test d'export. |
| Node 22 : tests ciblés diagnostic et serveur | Borne de journal, confidentialité, refus d'accès, export JSON, requêtes HTTP malformées, surcharge WebSocket isolée et reprise. |
| Chromium + Node 22 : soirée | Accueil, téléchargement réel du diagnostic, reprise, abandon confirmé/annulé, clôture, priorité Music Studio : réussis. |
| Chromium + Node 22 : bibliothèque | Filtres combinés, tris, colonnes, comparaison, opérations groupées, playlists, œuvres, fiches, découverte et 6 000 références : réussis après adaptation du scénario. |
| Chromium + Node 22 : répétition | 10 figurants, reconnexion, résultats, séparation des soirées, sélection au clavier et première manche du Tyrolien : réussis après adaptation du scénario. |
| Audit npm de production | 0 vulnérabilité connue. |

Les autres scénarios navigateur de CI, le matériel Batocera et les essais de charge finaux ne sont pas certifiés par ces résultats. Les gros fichiers et styles restant justifient un découpage progressif seulement quand une évolution fonctionnelle et les tests associés le permettent : pas de réécriture générale ni de conflit volontaire avec Music Studio. Les résultats des mesures 300 joueurs et la validation finale relèvent du chantier 06.
