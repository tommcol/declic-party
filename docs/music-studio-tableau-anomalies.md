# Music Studio — chantier 08 : tableau de bord des anomalies

## Utilisation
Dans **Ma bibliothèque → À vérifier**, le tableau de bord remplace l'entrée ancienne, laquelle reste accessible par « Ancien suivi / correction en série ».

- Les 13 compteurs utilisent le même ensemble de références actives (alias regroupés et exclusions respectés) et le même prédicat que la liste. Cliquer sur un compteur réinitialise les filtres afin de retrouver exactement son effectif. Les filtres sont ensuite combinables.
- Le taux de complétude est le nombre de données présentes rapporté aux champs applicables du chantier 07 ; il ne signifie pas que les données ont toutes été contrôlées. « Entièrement vérifiées » exige une valeur présente et un statut vérifié ou manuel pour chaque champ applicable. Les états non applicables sont exclus.
- « Exploitables » désigne les références qui ont une identité et une source audio associée sans indisponibilité connue, ou un MP3 local indexé. Ce n'est pas une garantie de lecture : la préparation réelle des jeux vérifie encore les médias. L'extrait Deezer est évalué indépendamment du MP3, même lorsque celui-ci est prioritaire pour jouer.
- Les affiches ne sont contrôlées que pour les titres liés à une œuvre cinéma/TV confirmée et applicable. Une absence de MP3, d'album ou d'affiche n'empêche pas un jeu audio ordinaire.
- Priorités selon les données : audio/identité bloquants, année/pochette nécessaires aux mécaniques concernées, incertitudes/doublons à examiner, enrichissement secondaire. Le sélecteur de jeu permet de reclasser une donnée manquante bloquante pour sa mécanique.
- La qualité d'une playlist affiche ses titres, sources exploitables, extraits manquants/indisponibles, images, métadonnées et nombre de références potentiellement compatibles pour chacun des huit jeux actifs. Cinéma musical est archivé dans le code actuel ; la frise cinéma et les playlists écran sont prises en compte. Les quantités minimales, dates distinctes, propositions et disponibilité réelle des deux versions d'une reprise sont toujours vérifiées à la préparation d'une partie.
- « Corriger » revient à la fiche centrale et ouvre l'onglet adapté. Les outils Deezer, écoute, pochette/affiche, import local et liens existants ne sont pas dupliqués. Au retour, le tableau est actualisé et conserve ses filtres, sa page et autant que possible sa position.
- Les actions groupées utilisent la sélection visible (ou l'ensemble des résultats sélectionnés), la file persistante du chantier 07 et ses états, validations manuelles, pauses, arrêt et reprise. Les champs renseignés sans incertitude/erreur sont écartés d'une recherche de compléments, et les éléments devenus inutiles sont recontrôlés avant chaque étape. Un échec mémorisé n'est relancé que par la commande de relance ou le contrôle individuel. Le traitement ne se poursuit pas automatiquement lorsque son panneau est fermé.

## Technique
Endpoint local authentifié GET /api/library/quality : lecture groupée des données, des statuts persistants, des associations d'albums/œuvres et des playlists intégrées/personnalisées/importées. Le navigateur conserve un instantané compact et n'affiche que 40 lignes à la fois. Aucune recherche externe au chargement ; les images déjà associées peuvent être chargées par le navigateur. Les corrections restent celles des chantiers précédents.
Extension additive à POST /api/library/verifications : sélection explicite d'identifiants, contrôlée et bornée ; pas de nouvelle base ni changement du format des MP3. Les recherches sont interdites pendant une soirée active comme auparavant.

## Contrôles
Tests automatisés ciblés : tests/music-quality.test.mjs et tests/music-verification.test.mjs : cohérence compteurs/listes, filtres, 6 000 références fictives, sources audio indépendantes, affiches applicables, SQLite, API authentifiée, file sélectionnée, correction et absence de recherche répétitive.
Suite de régression : 309 tests automatisés réussis. Le test Chromium tests/browser-music-quality.mjs a réussi sur données simulées : compteur, filtrage, correction, retour, lot ciblé, actualisation, playlist. (Nécessite Playwright et Chromium.) Aucun accès aux données Batocera réelles, aucun balayage Deezer, aucune modification des règles ou intervention Cloudflare.
La couverture des pistes audio, de la qualité réelle des médias et des compatibilités de parties complètes est à confirmer sur l'installation utilisateur.

## Retour arrière
Le code est limité à show-experience. Les tables de vérification du chantier 07 sont conservées sans migration destructive. Sauvegarder DECLIC_DATA_DIR avant une mise à jour manuelle ; un retour au commit précédent restaure l'ancien écran et ne supprime pas les données.
