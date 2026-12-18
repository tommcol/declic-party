# Chantier 02 — performances du chargement local (bloc 1)
Base mesurée : 661a71b6774419dbecdee0e137feb486fb62bce4, branche show-experience.

## Changements
- Routes locales inchangées (/join?code=…, /, /tv, /cartoucheur), moteur de jeu et protocole réseau communs. HTML par usage, CSS spécifiques régie/attente retirés du chargement joueur; styles à périmètre TV explicite écartés dans les deux feuilles générées /player-*.css. Sources CSS inchangées.
- Imports dynamiques des outils bibliothèque, analyse, ressources, affiches et paroles. La régie et la TV conservent le QR; la TV précharge le moteur de décor. Three.js était déjà chargé à la demande; le catalogue complet est côté serveur.
- Logo local : dérivé WebP 1671 × 941 de 244 956 o, source originale 1 563 068 o conservée. Qualité 62, alpha 85; RMSE normalisé mesuré 0,0261 sur l'image complète. Vérifier visuellement sur grand écran.
- Préparation en mémoire au démarrage (Gzip niveau 6, Brotli niveau 5, aucun paquet supplémentaire). Les serveurs live/répétition partagent les mêmes buffers. Pas de recompression des médias ni de modifications de la distribution des MP3 utilisateur. ETag par représentation, Vary, HEAD, 304, plages de lecture pour médias statiques. HTML et API non mis en cache; JS/CSS versionnés mis en cache immuable; révision obsolète refusée (409). Les autres médias sont revalidés. Aucun service worker.
- En cas d'échec du chargement, message + actualisation; outils non montés si changement d'écran.
- Rendu : évite certains remplacements d'arbres identiques (cartoucheur, équipes, karaoké joueur), conserve le défilement d'une même manche; champs de chrono modifiés seulement si le texte change. Le moteur de rendu, le focus existant, les règles et les animations restent en place.

## Mesures reproductibles
node scripts/measure-local-loading.mjs . --load (Node 24.24 dans l'environnement de développement, loopback HTTP; données SQLite temporaires). Pour la référence, lancer le même script en fournissant le répertoire d'une copie de la révision indiquée ci-dessus.

Parcours synthétique du graphe des imports initiaux, avec branches dynamiques prévues pour les rôles; pour Studio, ouverture de la bibliothèque. Inclut le logo pour accueil/TV. Ne mesure pas les fontes, autres images chargées via CSS, API, WebSocket ni les mesures navigateur FCP, TTI, Wi-Fi ou CPU/mémoire Batocera. Octets des corps HTTP, hors en-têtes; warm = simulation du cache immuable + revalidation ETag. Une seule navigation TV canvas, hors iframe externe.

| Interface | JS avant / après (o) | CSS avant / après (o) | Requêtes avant / après | Transfert à froid avant / après (o) |
|---|---:|---:|---:|---:|
| Joueur | 1 194 226 / 700 336 | 307 118 / 244 327 | 47 / 28 | 1 502 347 / 258 595 |
| Régie | 1 194 226 / 761 239 | 307 118 / 307 118 | 48 / 33 | 3 065 415 / 530 437 |
| TV canvas | 1 194 226 / 823 555 | 307 118 / 298 420 | 48 / 36 | 3 065 415 / 550 305 |
| Cartoucheur | 1 194 226 / 700 336 | 307 118 / 291 439 | 47 / 28 | 1 502 347 / 267 700 |
| Studio bibliothèque | 1 194 226 / 1 086 498 | 307 118 / 307 118 | 47 / 41 | 1 502 347 / 373 066 |

Joueur : -37,1 % JS/CSS bruts, -82,8 % de transfert HTML + JS + CSS. Relevé final après ajustement du message de reprise : 700 361 o JS, 244 327 o CSS, 258 669 o transférés; 529 o à chaud au lieu de 1 502 347 o. Ce résultat ne garantit pas la vitesse de rendu du navigateur.

| Clients synthétiques | Requêtes avant / après | Erreurs avant / après | P95 chargement avant / après (ms) | CPU total avant / après (ms) |
|---:|---:|---:|---:|---:|
| 10 | 470 / 280 | 0 / 0 | 207 / 126 | 318 / 153 |
| 50 | 2350 / 1400 | 0 / 0 | 953 / 422 | 1277 / 564 |
| 100 | 4700 / 2800 | 0 / 0 | 1840 / 869 | 2542 / 1232 |
| 200 | 9400 / 5600 | 0 / 0 | 3579 / 1830 | 4912 / 2512 |
| 300 | 14100 / 8400 | 0 / 0 | 5066 / 2301 | 6566 / 3253 |

300 clients : 450,7 Mo → 77,6 Mo de corps HTTP transférés. Mesure synthétique et non 300 navigateurs. La préparation des variantes ajoute environ 0,15 à 0,27 s au démarrage. Après optimisation du calcul de révision, le RSS observé au démarrage augmente d'environ 13,9 Mo (référence : +1,7 Mo; allocation temporaire zlib et buffers inclus); CPU mesuré client + serveur. La mémoire n'est donc pas annoncée comme réduite. Pas de compression pendant une soirée.

## Validation et limites
- Suite de régression finale : 363 tests passés, 0 échec. Vérification syntaxique et liaison de 51 modules JS versionnés. Test réseau existant : 300 réponses acquittées en 893 ms, 300 reconnexions, 0 erreur signalée, replay écrit idempotent.
- Tests HTTP : URL, négociation Gzip/Brotli, identité des corps décodés, révision, cache et HTTP 206/416; client lent artificiel, coupure et reprise d'une requête média. Aucun changement au protocole WebSocket.
- Chromium absent dans l'environnement : FCP/TTI, compatibilité anciens mobiles, visuel et interactions réelles restent à tester.
- Le seuil 140–280 Ko bruts n'est pas atteint : environ 945 Ko bruts restent essentiellement dus au monolithe app.js, à la logique commune et aux styles partagés. Pas de suppression de fonctionnalité pour forcer le seuil. Le découpage profond du moteur et le rendu incrémental généralisé restent à faire après validation navigateur. Le chargement progressif des autres ressources de jeu reste à affiner.
- Pas de déploiement Cloudflare, pas de modification des règles ou données de musique.
