# Music Studio — chantier 07 : mémoire des vérifications

## Utilisation

Dans Ma bibliothèque, ouvrir **Mémoire des vérifications**. Sélectionner les types d'informations puis choisir :
- Vérifier les éléments manquants : ignore les validations, les échecs définitifs et les réexamens déjà tentés ; reprend les erreurs temporaires arrivées à échéance.
- Réessayer les recherches infructueuses : relance les échecs, les erreurs temporaires et les ambiguïtés déjà examinées.
- Vérifier les nouveaux titres : cible les titres importés sans mémoire de traitement.
- Forcer une vérification complète : demande une confirmation ; ne déverrouille jamais les corrections manuelles.
- Depuis l'historique de chaque fiche : consulter les dix états et revérifier uniquement cette chanson. Les états peuvent être renseignés manuellement avec une source.

La progression compte des champs, pas simplement des chansons. Les résultats, erreurs, éléments ignorés et propositions à contrôler sont séparés. Les commandes Pause, Arrêt et Reprise conservent le curseur. Fermer l'onglet ou arrêter le serveur n'efface pas cette progression : ouvrir le panneau et appuyer sur Reprendre. La recherche est volontaire et pilotée par le panneau (pas de tâche externe en arrière-plan). Trois titres consécutifs rencontrant une erreur temporaire déclenchent une pause automatique.

Les anciennes commandes de recherche automatique d'extraits et de pochettes distantes ouvrent la nouvelle mémoire sur le type choisi. L'extraction locale de pochettes, les imports Deezer, la classification externe et les corrections préexistantes restent disponibles.

## Stockage et migration

Tables additives dans le SQLite de bibliothèque, propre à l'animateur, dans DECLIC_DATA_DIR :
- library_verification : état individuel par champ, source, résultat, date ISO lorsqu'elle est connue, tentatives et échéance, empreinte des dépendances ;
- library_verification_values : valeurs automatiques manquantes, isolées du catalogue existant, appliquées uniquement si l'identité et la référence restent compatibles ;
- library_verification_job, library_verification_queue et library_verification_shared : progression, file fixe et cache de recherches partagées.

Aucune modification du catalogue embarqué ni des MP3. Aucune réinitialisation de la base. Les corrections protégées, les états enregistrés sur les fiches, les statuts audio antérieurs et leurs tentatives, les échecs de recherche de pochettes, les ressources partagées et les classifications explicitement calculées sont repris à la lecture. Les anciens états sans date connue n'en inventent pas. Une donnée simplement présente reste non vérifiée. Aucune recherche externe au démarrage ou à l'ouverture d'une fiche.

Les empreintes séparent les dépendances : crédits, références, édition, image, œuvre, MP3, année, genres, classification. Un changement de pochette n'invalide pas l'audio. Un changement de titre ou d'interprète rend obsolètes les résultats automatiques dépendants. Les champs verrouillés, même s'ils ont été volontairement vidés, restent protégés.

## Fournisseurs et qualité des résultats

Recherche groupée des métadonnées nécessaires d'un titre, association prudente par crédits et ISRC ; pas d'appel album pour le genre s'il n'est pas demandé. Les éditions ambigües sont à vérifier. Les années originales passent par MusicBrainz et un ISRC concordant ; une date d'édition Deezer ne suffit pas. Les divergences sont conservées comme propositions dans le résultat, sans écrasement. Les métadonnées manquantes concordantes sont complétées lorsque disponibles (album, année, genres, ISRC, pochette). Une classification divergente reste à confirmer par les outils existants.

Les extraits sont contrôlés par ouverture du flux et lecture du premier bloc, sans téléchargement intégral ; ce n'est pas un test complet de décodage. Les pochettes Deezer sont contrôlées par réponse image du CDN. Les affiches utilisent le service local existant, avec ses propres validations et sa mémoire. Les MP3 sont vérifiés par rapport à l'index local ; pour découvrir de nouveaux fichiers, utiliser l'indexation MP3 existante. Les recherches d'images sont mutualisées pour une même édition Deezer identifiée et une même œuvre confirmée ; les éditions incertaines ne sont pas fusionnées. Le cache d'album Deezer du chantier 05 est réutilisé. Les erreurs réseau sont temporaires, avec délai de 5 minutes à 7 jours suivant les tentatives, et non des absences définitives.

## Contrôles et limites

Chantier exclusivement local Node, pas de déploiement Cloudflare ni de nouveau service payant. Une requête de progression traite un titre à la fois, temporisée côté interface (1,2 s), avec verrou côté serveur et contrôle origine/authentification. Un traitement entamé avant le début d'une soirée ne peut pas lancer un nouveau lot pendant celle-ci. Les corrections concurrentes sont comparées avant d'enregistrer un résultat. Le traitement ne réécrit pas les données d'une fiche déjà protégée.

Tests : tests/music-verification.test.mjs (8 tests, dont SQLite et Worker local), compilation du bundle, régressions musicales/jeu et interfaces Music Studio. Les appels externes des tests ciblés sont simulés ; aucun balayage de la bibliothèque de production. Le test réel sur Batocera, la qualité de lecture audio complète, la disponibilité réelle des fournisseurs et le rendu navigateur restent à valider sur l'installation utilisateur.

Comme les tables sont additives, le retour au commit précédent ne supprime pas les données de vérification. Pour préserver également les nouvelles données, conserver le dossier DECLIC_DATA_DIR lors d'une mise à jour et sauvegarder le dossier de données avant une opération manuelle.
