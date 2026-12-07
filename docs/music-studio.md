# Music Studio — analyse locale et déportée

Accessible dans Accueil > Paramètres et outils > Music Studio. Le mode normal analyse sur le serveur qui héberge Déclic Party. Le mode réception est facultatif : il indexe les MP3, importe les analyses d'un autre ordinateur et ne lance pas l'analyse acoustique.

## Installation sur un seul ordinateur ou sur le PC de préparation

Node.js 22 récent, FFmpeg et FFprobe disponibles dans PATH. Installer la même branche show-experience sur chaque machine (npm ci). Configurer DECLIC_MP3_DIR vers le dossier MP3 lisible par cette machine, éventuellement un partage réseau. Lancer node dev.mjs. Sous Windows PowerShell, par exemple : $env:DECLIC_MP3_DIR = 'D:\Musique' (adapter le chemin), puis node dev.mjs. Aucun service cloud ni clé Gemini ne sont nécessaires à Music Studio. La bibliothèque et les résultats sont stockés dans DECLIC_DATA_DIR ou .declic-local.

1. Ouvrir Music Studio, indexer les MP3 (y compris les fichiers déjà indexés avant cette mise à jour, pour calculer leur empreinte SHA-256).
2. Sur le PC qui effectue le traitement, sélectionner le premier mode, lancer les analyses. Pause après le fichier en cours, reprise en ignorant les fichiers déjà traités. Les erreurs sont affichées.
3. En mode déporté, exporter le JSON depuis le PC de préparation. Sur le serveur, sélectionner le mode réception, indexer les mêmes MP3, importer le JSON. Les chemins et noms peuvent différer, mais les octets du MP3 doivent être identiques.
4. Consulter et écouter les passages proposés. Les extraits sont produits localement par FFmpeg. Les MP3 originaux ne sont jamais modifiés.

Le moteur initial utilise FFmpeg, l'énergie sonore et une analyse de chroma légère, afin de proposer des passages non silencieux et des groupes similaires. La difficulté est une estimation, pas une mesure de notoriété. Pas de classification explicite couplet/refrain, ni de transcription de paroles pour l'instant. Les fichiers de plus de 15 minutes sont signalés. Aucun envoi de musique sur Internet. Le JSON est versionné et vérifié avant import. Limite d'import : 32 Mio. Le fichier music-analysis.json est à sauvegarder avec le reste du dossier de données. Le moteur n'a pas encore été comparé sur les 50 chansons réelles du cahier des charges.

Une soirée active doit être clôturée avant de lancer l'analyse acoustique depuis le même profil. Ne pas lancer l'indexation ou les analyses pendant une soirée sur le serveur de jeu. Le PC déporté peut travailler indépendamment.

Motion Studio : la version statique du laboratoire est embarquée dans Show Experience à partir de la branche motion-studio, sans modifier cette branche. Le bouton ouvre le laboratoire dans une fenêtre séparée. Les animations du laboratoire ne remplacent pas automatiquement celles des jeux.
