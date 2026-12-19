# Chantier 04 — Sécurisation de l’animation

## Régie
- Un diagnostic repliable est disponible dans le salon et la préparation. Il vérifie le serveur, le salon, le stockage, l’écriture SQLite, les ressources système et la banque de jingles. Il indique l’état WebSocket et TV connu de la régie.
- Le test sonore nécessite une confirmation audible de l’animateur. La présence d’une TV sur le réseau ne prouve pas que le téléviseur diffuse réellement le son ou l’image.
- Le parcours affiche trois étapes : jeu et règles, playlists, lancer. Les contrôles existants de sélection compatible, nombre de titres, audio et pochettes indispensables restent effectués à la préparation du jeu. Les visuels optionnels n’empêchent pas la préparation.

## Sécurité et reprise
- Les mêmes identifiants de régie permettent de reprendre une soirée sans ressaisie. Un autre navigateur sur le PC serveur peut récupérer localement ; un autre appareil du LAN doit fournir le code de configuration distante affiché au démarrage du serveur (ou posséder le jeton de régie déjà enregistré).
- Les requêtes HTTP malformées sont rejetées avant dispatch. Les commandes émises par le tableau de bord comportent le contexte de partie ; le serveur rejette les actions devenues obsolètes et la régie filtre les clics rapprochés. Le cartoucheur déduplique la dernière requête identique.
- SQLite utilise WAL et synchronous=FULL. La perte de connexion de la régie ne réautorise pas les traitements secondaires si le jeu reste en cours. Les sauvegardes et paramètres existants sont conservés.
- Aucun déploiement Cloudflare, aucune migration destructrice.

## Contrôles à poursuivre
Le contrôle sonore physique, la qualité du Wi-Fi, chaque écran et les coupures électriques réelles exigent le matériel. Le diagnostic ne prétend pas les certifier automatiquement. Les tests navigateur sont distincts des tests Node. Avant utilisation réelle, lancer une répétition et vérifier le comportement du nouveau panneau et de la reprise à distance.

## Complément — diagnostic musical et mise en pause
- Dans l'étape playlists/participants, la régie calcule la compatibilité des titres sélectionnés, les MP3 accessibles, les sources connues, les pochettes et les affiches. Elle teste au plus deux sources audio ; le contrôle de lecture exhaustif reste celui de la préparation réelle du jeu. Le résultat est invalidé si la sélection change.
- Une demande de création/reprise réserve la priorité à la soirée avant de démarrer. Les analyses FFmpeg et All-In-One reçoivent un signal d'interruption ; la dernière analyse complète ou légère déjà enregistrée est conservée. L'indexation termine le fichier en cours et conserve le curseur. L'automatisation ne comptabilise pas un titre interrompu comme terminé et retrouve sa file après la soirée.
- Une écriture ou opération non interruptible déjà en cours dispose d'un court délai de cinq secondes pour finir ; si elle reste active, la régie propose de réessayer au lieu de risquer une incohérence. Les traitements manuels suspendus restent relançables, sans recalcul des résultats déjà enregistrés.
