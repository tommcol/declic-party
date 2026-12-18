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

## Bloc 2 — modules par usage et chargement du Tyrolien

Base : 85a2bb01ea16334b6945218fc44595665ee4efdf. Les imports de préparation du catalogue et de gestion audio (SoundDesk, cues) ne s'exécutent plus sur /join ni /cartoucheur. Les titres/identifiants éditoriaux et le stockage IndexedDB sont isolés dans des modules communs légers. Les fonctions de scène spécifiques TV sont isolées de l'identité graphique partagée; la façade show.js conserve les exports existants. La TV précharge le moteur de mouvement comme précédemment. Aucun changement de règles, de protocole réseau, de données utilisateur ou de sources graphiques.

Le module d'interface Tyrolien est chargé uniquement sur sélection, prévisualisation ou réception d'un état Tyrolien. Les appels concurrents partagent le même chargement; en cas d'échec, l'utilisateur peut actualiser. La génération CSS joueur élimine également les règles dont les sélecteurs sont exclusivement régie, bibliothèque ou cartoucheur; conserve les groupes mixtes et animations. Le rendu legacy Tyrolien ne remplace plus son contenu s'il est identique; les compteurs vote, karaoké, Tyrolien et l'état buzzer évitent les écritures répétées.

### Mesures du bloc 2

Même méthode HTTP locale que le bloc 1. Le parcours synthétique inclut désormais les imports dynamique du catalogue, de l'audio et des composants TV selon le rôle. Il ne représente ni un navigateur complet ni une mesure de rendu. L'interface Studio correspond à l'ouverture de la bibliothèque, pas à l'ensemble des outils.

| Interface | JS brut (o) | CSS brut (o) | Requêtes | Transfert à froid (o) | Transfert à chaud (o) |
|---|---:|---:|---:|---:|---:|
| Joueur | 586 243 | 214 926 | 25 | 213 580 | 529 |
| Joueur + module Tyrolien | 612 366 | 214 926 | 26 | 222 286 | 529 |
| Régie | 711 837 | 307 118 | 35 | 515 243 | 555 |
| TV canvas | 761 856 | 298 420 | 38 | 527 615 | 536 |
| Cartoucheur | 586 243 | 291 439 | 25 | 227 440 | 526 |
| Studio bibliothèque | 1 037 096 | 307 118 | 43 | 357 875 | 555 |

Joueur : 801 169 o bruts JS/CSS contre 1 501 344 o au départ (-46,6 %), et 213 580 o sur le réseau contre 1 502 347 o (-85,8 %). Le gain de transfert depuis le bloc 1 est de 45 089 o (-17,4 %). Le module Tyrolien ajoute 26 123 o JS (8 706 o compressés) uniquement lorsque requis. Les requêtes régie/TV augmentent légèrement avec le découpage en modules, mais le total transféré diminue.

| Clients HTTP synthétiques | Requêtes | Erreurs | P95 (ms) | CPU total (ms) | Transfert (o) |
|---:|---:|---:|---:|---:|---:|
| 10 | 250 | 0 | 186 | 232 | 2 135 800 |
| 50 | 1250 | 0 | 707 | 998 | 10 679 000 |
| 100 | 2500 | 0 | 1041 | 1532 | 21 358 000 |
| 200 | 5000 | 0 | 1575 | 2376 | 42 716 000 |
| 300 | 7500 | 0 | 2105 | 3099 | 64 074 000 |

Les résultats CPU et latence fluctuent selon la charge de l'environnement : les petits lots étaient plus lents que lors du bloc 1; à 300 clients le P95 a diminué de 2301 à 2105 ms. Le RSS de démarrage a varié considérablement selon les exécutions (GC); impossible de conclure à une réduction mémoire. Pas de résultat extrapolé au processeur Batocera.

### Validation et reste à faire
- Tests ajoutés : 4 démarrages réels des modules JS avec DOM simulé (QR joueur, régie, TV attente, association cartoucheur); 2 tests du chargeur différé (concurrence et échec). Extension du test CSS.
- Suite finale : 369 tests réussis, zéro échec. Liaison syntaxique de 57 modules JavaScript distribués.
- Le seuil 140–280 Ko bruts n'est pas atteint. Le fichier app.js reste monolithique (environ 435 Ko); le découpage profond des vues de régie, la séparation du rendu des autres jeux et des styles communs ainsi que la validation du rendu incrémental restent nécessaires. La meilleure stratégie est une extraction par groupes fonctionnels préservant les dépendances, plutôt qu'une réécriture.
- Pas de navigateur Chromium disponible dans cet environnement : aucune validation visuelle ni mesure FCP/TTI, compatibilité anciens mobiles et interactions physiques ne sont revendiquées.

## Bloc 3 — point d'entrée QR indépendant et vues chargées par jeu

Base : ced8dc4acb03ac7c126a33c66f00e787606afe05.

- Le premier formulaire QR utilise le même HTML, les 40 avatars et les mêmes styles que le moteur. Il ne charge pas app.js avant une première interaction (focus, clavier, pointeur, saisie). À la soumission, le chargement en cours est partagé; la soumission est transmise une seule fois après montage du moteur, sans remplacer le formulaire, la saisie ou le focus. Un joueur ayant une session enregistrée reconnecte immédiatement; une erreur d'import affiche une action de réessai.
- 29 fonctions de préparation (accueil, configuration, playlists, catalogue et espaces musicaux), 14 fonctions de rendu TV et 2 vues cartoucheur ont été extraites d'app.js. Les modules propres à chaque rôle sont chargés en parallèle seulement si nécessaires; aucune nouvelle dépendance. Le contexte des vues lit toujours l'état de référence du moteur existant.
- Bingo, Frise, Dernier survivant, Reprises/Cinéma et Pochettes ont chacun une vue joueur chargée à la demande; le module Tyrolien du bloc précédent reste indépendant. Préchargement dès l'annonce du jeu, partage de la promesse, reprise après erreur. L'acquittement d'affichage d'une question attend que la vue requise soit disponible. Les fonctions de jeu, le protocole et les données de partie n'ont pas changé.
- Réglage des styles du cartoucheur via des feuilles filtrées conservant ses classes; réduction ciblée des styles de régie/musique sur mobile. Les sources graphiques sont intactes. Le calcul de révision inclut aussi le filtre CSS.
- Mise à jour locale du score/de l'indicateur de connexion uniquement si le reste du HTML est identique. Pour tout changement de question, réponse, animation ou classement, conserver le rendu existant et ses protections de focus/défilement. Le cache de rendu vérifie désormais l'identité du nœud effectivement monté.

### Mesures finales de ce bloc (Node 24.24, locale HTTP)

Même méthode que précédemment, mais le parcours joueur distingue désormais **le premier formulaire sans interaction** du chargement complet après identification/reconnexion. Les simulations de 10 à 300 clients incluent les ressources du moteur (pas seulement le formulaire). Aucun résultat FCP/TTI navigateur n'est déduit de ces chiffres.

| Interface / parcours | JS brut (o) | CSS brut (o) | Requêtes | Transfert à froid (o) | À chaud (o) |
|---|---:|---:|---:|---:|---:|
| Joueur : formulaire QR | 13 060 | 204 291 | 6 | 52 813 | 530 |
| Joueur : moteur commun inclus | 531 634 | 204 291 | 28 | 198 178 | 530 |
| Joueur + Tyrolien | 557 757 | 204 291 | 29 | 206 884 | 530 |
| Joueur + Bingo | 536 299 | 204 291 | 29 | 200 040 | 530 |
| Joueur + Frise | 533 851 | 204 291 | 29 | 199 182 | 530 |
| Joueur + Dernier survivant | 534 510 | 204 291 | 29 | 199 449 | 530 |
| Joueur + Reprises/Cinéma | 533 161 | 204 291 | 29 | 198 939 | 530 |
| Joueur + Pochettes | 533 275 | 204 291 | 29 | 199 012 | 530 |
| Régie | 708 233 | 307 118 | 39 | 515 578 | 555 |
| TV canvas | 724 527 | 298 420 | 42 | 519 565 | 536 |
| Cartoucheur | 540 585 | 209 049 | 29 | 201 727 | 536 |
| Studio bibliothèque | 1 033 492 | 307 118 | 47 | 358 213 | 555 |

Le formulaire atteint la plage indicative de 140–280 Ko bruts (217 351 o JS/CSS). Le parcours complet reste à 735 925 o bruts, contre 1 501 344 o au départ (-51,0 %), et 198 178 o transférés contre 1 502 347 o (-86,8 %). Le trafic du formulaire seul diminue de 96,5 % par rapport à l'entrée commune initiale. En cas de retour d'un joueur identifié, le parcours complet est chargé immédiatement; aucun report artificiel à la première manche.

| Clients HTTP synthétiques | Requêtes | Erreurs | P95 (ms) | CPU client + serveur (ms) | Transfert (o) |
|---:|---:|---:|---:|---:|---:|
| 10 | 280 | 0 | 158 | 243 | 1 981 780 |
| 50 | 1400 | 0 | 514 | 651 | 9 908 900 |
| 100 | 2800 | 0 | 698 | 932 | 19 817 800 |
| 200 | 5600 | 0 | 1412 | 1956 | 39 635 600 |
| 300 | 8400 | 0 | 2140 | 2822 | 59 453 400 |

À 300 clients : environ 59,5 Mo de corps HTTP contre 450,7 Mo au départ. Le P95 de 2,14 s est proche de celui du bloc 2 (2,105 s), et inférieur à la référence (5,066 s). Variations constatées entre exécutions; aucune garantie de latence ou de mémoire physique sur Batocera. Le nombre de requêtes augmente sur les rôles découpés, mais les modules sont petits, compressés, parallélisés et versionnés.

### Validation
- Suite complète : 377 tests réussis, zéro échec. La correction finale d'un garde de rôle pour les événements spectacle a été suivie d'une exécution ciblée réussie (16 tests, dont démarrages, transmission du formulaire, reconnexion, échec, métadonnées, pagination, QCM TV, sélection des modules et HTTP/cache).
- 69 modules distribués liés syntaxiquement; toutes les destinations d'import dynamique vérifiées; exécution isolée des cinq vues spécialisées avec état de jeu simulé et options rendues.
- Chromium et Playwright : aucun exécutable navigateur utilisable dans cet environnement (le lanceur Chromium est présent mais sa cible manque). Aucun test réel de smartphone, de Scale to Fit, de rendu des animations ou de FCP/TTI n'est déclaré réussi.

### Limites restantes
Le formulaire atteint l'objectif initial, mais le moteur commun app.js fait encore environ 377 Ko et contient notamment des commandes/états de régie non indispensables à chaque joueur. Le découpage profond des gestionnaires de commandes partagés, les mesures navigateur et l'évaluation mémoire sur matériel réel restent nécessaires pour valider complètement l'objectif de légèreté en jeu. Le rendu Grand Soir, les règles et les sources sont conservés sans réécriture; aucune intervention Cloudflare.

## Bloc 4 — séparation des commandes de préparation et bilan de clôture

Base : 302fdfdbee010d5a703cf4f9ad75c84f004fcfb6.

22 fonctions de préparation et lancement sont désormais dans `host-commands.js`, importé uniquement par la régie (et son espace Music Studio), parallèlement aux vues. Préparation et vérification des extraits/pochettes, constitution des sélections, choix de réserve, lancement USB/téléphone et changements de catalogue conservent leurs traitements et les mêmes références d'état, y compris au retour des requêtes asynchrones. Le moteur commun a diminué de 377 186 à 352 370 o. Les fonctions partagées et le protocole restent dans leur socle d'origine. Le module est inclus dans la distribution versionnée.

### Comparatif final avant/après

| Interface | JS brut final (o) | CSS brut final (o) | Requêtes avant / après | Transfert à froid avant / après (o) | À chaud final (o) |
|---|---:|---:|---:|---:|---:|
| Joueur : formulaire QR | 13 060 | 204 291 | 47 / 6 | 1 502 347 / 52 813 | 529 |
| Joueur : moteur commun inclus | 506 818 | 204 291 | 47 / 28 | 1 502 347 / 191 160 | 529 |
| Régie | 719 240 | 307 118 | 48 / 40 | 3 065 415 / 518 419 | 555 |
| TV canvas | 699 711 | 298 420 | 48 / 42 | 3 065 415 / 512 548 | 535 |
| Cartoucheur | 515 769 | 209 049 | 47 / 29 | 1 502 347 / 194 707 | 535 |
| Studio bibliothèque | 1 044 499 | 307 118 | 47 / 48 | 1 502 347 / 361 045 | 555 |

Le point d'entrée QR demeure à 217 351 o de JS/CSS bruts, dans la cible indicative. Le moteur chargé après interaction est à 711 109 o bruts, soit -52,6 % par rapport à la référence; -87,3 % de transfert HTML/JS/CSS. Le module de préparation ajoute une requête à la régie et à la bibliothèque, mais ne touche pas les smartphones. Les résultats sont issus du graphe des ressources HTTP, pas d'un navigateur réel; aucun changement au catalogue, aux sources médias, à la logique de jeu, aux décors ou aux animations.

| Clients HTTP synthétiques | Requêtes | Erreurs | P95 (ms) | CPU client + serveur (ms) | Transfert (o) |
|---:|---:|---:|---:|---:|---:|
| 10 | 280 | 0 | 253 | 217 | 1 911 600 |
| 50 | 1400 | 0 | 607 | 620 | 9 558 000 |
| 100 | 2800 | 0 | 955 | 1167 | 19 116 000 |
| 200 | 5600 | 0 | 1665 | 2197 | 38 232 000 |
| 300 | 8400 | 0 | 2184 | 2813 | 57 348 000 |

À 300 clients, la référence était 450 704 100 o, 14 100 requêtes, P95 5 066 ms et 6 566 ms CPU client + serveur : réduction du trafic de 87,3 %, P95 observé réduit de 56,9 %. Le dernier bloc améliore le poids, mais pas systématiquement la latence par rapport au bloc précédent. Les chiffres RSS sont trop sensibles aux allocations/GC pour conclure à une réduction mémoire. Démarrage du serveur mesuré à 332 ms dans cette exécution Node 24, non transposable au matériel de production.

### Clôture et contrôle physique à prévoir

Les tests ciblés incluent l'invalidation du cache de préparation lors d'un changement de sélection en cours de requête, le maintien du verrou jusqu'à la fin des traitements et sa libération après erreur, ainsi que le remplacement d'un extrait indisponible par une réserve. Le seuil de poids du parcours joueur complet n'est pas atteint : il reste du code et des styles communs à affiner si les mesures sur appareils le justifient. Ne pas risquer de casser les commandes de jeu ou les animations en poursuivant un découpage sans validation navigateur. Le développement est arrêté à ce palier de stabilité; les essais physiques avec Node 22/Batocera, anciens mobiles, QR, lecture média, Scale to Fit, Wi-Fi dégradé et TV restent à effectuer. FCP/TTI, mémoire réelle et intégrité visuelle des animations ne sont pas validés par les tests HTTP ou DOM simulé. Aucun déploiement Cloudflare.

Suite finale sur Node 24.24 : 379 tests réussis, zéro échec (97,7 s). Les 16 tests ciblés d’interface ont également été relancés avec succès.
