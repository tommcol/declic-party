# Music Studio — analyse locale et déportée

Accessible dans Accueil > Paramètres et outils > Music Studio. Le mode normal analyse sur le serveur qui héberge Déclic Party. Le mode réception est facultatif : il indexe les MP3, importe les analyses d'un autre ordinateur et ne lance pas l'analyse acoustique.

## Installation sur un seul ordinateur ou sur le PC de préparation

Node.js 22 récent, FFmpeg et FFprobe disponibles dans PATH. Installer la même branche show-experience sur chaque machine (npm ci). Configurer DECLIC_MP3_DIR vers le dossier MP3 lisible par cette machine, éventuellement un partage réseau. Lancer node dev.mjs. Sous Windows PowerShell, par exemple : $env:DECLIC_MP3_DIR = 'D:\Musique' (adapter le chemin), puis node dev.mjs. Aucun service cloud ni clé Gemini ne sont nécessaires à Music Studio. La bibliothèque et les résultats sont stockés dans DECLIC_DATA_DIR ou .declic-local.

1. Ouvrir Music Studio, indexer les MP3 (y compris les fichiers déjà indexés avant cette mise à jour, pour calculer leur empreinte SHA-256).
2. Sur le PC qui effectue le traitement, sélectionner le premier mode, lancer les analyses. Pause après le fichier en cours, reprise en ignorant les fichiers déjà traités. Les erreurs sont affichées.
3. En mode déporté, exporter le JSON depuis le PC de préparation. Sur le serveur, sélectionner le mode réception, indexer les mêmes MP3, importer le JSON. Les chemins et noms peuvent différer, mais les octets du MP3 doivent être identiques.
4. Consulter et écouter les passages proposés. Les extraits sont produits localement par FFmpeg. Les MP3 originaux ne sont jamais modifiés.

Le moteur initial utilise FFmpeg, l'énergie sonore et une analyse de chroma légère, afin de proposer des passages non silencieux et des groupes similaires. La difficulté est une estimation, pas une mesure de notoriété. Le moteur rapide ne prétend pas identifier précisément les couplets/refrains; le moteur approfondi facultatif fournit ces prédictions. Pas de transcription de paroles pour l'instant. Les fichiers de plus de 15 minutes sont signalés. Aucun envoi de musique sur Internet. Le JSON est versionné et vérifié avant import. Limite d'import : 32 Mio. Le fichier music-analysis.json est à sauvegarder avec le reste du dossier de données. Le moteur n'a pas encore été comparé sur les 50 chansons réelles du cahier des charges.

Une soirée active doit être clôturée avant de lancer l'indexation, l'import ou l'analyse acoustique depuis le même profil. Le serveur refuse ces traitements Music Studio si une soirée est active et refuse la création d'une soirée pendant le traitement d'un fichier. Le PC déporté peut travailler indépendamment.

Motion Studio : la version statique du laboratoire est embarquée dans Show Experience à partir de la branche motion-studio, sans modifier cette branche. Le bouton ouvre le laboratoire dans une fenêtre séparée. Les animations du laboratoire ne remplacent pas automatiquement celles des jeux.

## Lecture pendant les soirées

Lors de la préparation d'un jeu, les questions audio associées à des MP3 analysés reçoivent un repère choisi selon la difficulté et les groupes musicaux récemment utilisés. Le repère reste fixe pour la question et ses éventuelles reprises. Les questions sans analyse gardent leur extrait habituel. La régie signale au serveur le repère au démarrage effectif de la manche; une question n'est comptée qu'une fois. L'historique, limité aux 32 dernières utilisations par empreinte, reste dans music-excerpt-history.json (à sauvegarder). Il ne contient pas les noms des joueurs. Le choix privilégie la difficulté estimée demandée, puis les groupes non joués et les positions non jouées; il prend le niveau le plus proche si aucun passage de ce niveau n'existe. Aucune analyse acoustique n'est effectuée durant les jeux. Les notes synthétiques et Deezer ne sont pas modifiés. Les performances réelles et la synchronisation TV doivent être vérifiées sur les machines de l'utilisateur.

## Analyse approfondie facultative

Le moteur rapide reste le défaut et fonctionne avec FFmpeg uniquement. Le modèle open source [All-In-One](https://github.com/mir-aidj/all-in-one) prédit tempo et sections. Son installation (Python, PyTorch, NATTEN, modèles) est indépendante de Déclic Party et doit être adaptée au matériel selon sa documentation. Une première exécution peut télécharger les poids des modèles; les MP3 sont traités localement. Pas de clé API. La version d'origine est sous licence MIT; vérifier également les conditions des poids et dépendances avant redistribution. Aucun modèle n'est inclus dans Déclic Party.

Après installation et test de la commande allin1, définir DECLIC_ALLIN1_BIN avec le chemin de son exécutable ou allin1 s'il est dans PATH, et redémarrer Déclic Party. DECLIC_ALLIN1_DEVICE=cpu par défaut, cuda seulement si disponible. Le bouton Analyse approfondie devient accessible. Le serveur travaille sur un fichier à la fois (limite 15 minutes par fichier pour le processus du modèle) et nettoie les sorties intermédiaires temporaires. La première analyse rapide reste utilisable si elle existait et qu'une analyse approfondie échoue. Le moteur peut être trop lourd pour un PC sans accélération graphique. Les segments sont des prédictions, pas des annotations certifiées. Le label d'un extrait correspond à la section dominante, pas forcément aux 30 secondes entières. Le JSON reste compatible avec les anciennes analyses et peut être importé sur Batocera sans installer All-In-One. Aucun test du véritable modèle n'a encore été réalisé sur le PC de 2020.
