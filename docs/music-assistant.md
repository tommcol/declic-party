# Assistant musical local

Dans Bibliothèque musicale > Assistant musical, coller l'URL complète d'une playlist Deezer publique, analyser puis confirmer. Les références existantes sont conservées et les titres inconnus ajoutés. Les versions concurrentes sont signalées, pas fusionnées automatiquement. Une synchronisation remplace les appartenances à la playlist source, jamais les fichiers ni les autres playlists. Annuler revient au dernier état de l'overlay local (un lot pour le scan MP3 ou le classement).

Le dossier .declic-local (ou DECLIC_DATA_DIR) doit être conservé. Chaque profil animateur conserve son propre catalogue comme auparavant.

## Configuration Debian / Batocera

FFmpeg et FFprobe doivent être installés dans le même environnement Debian que Node. Les paramètres du serveur sont des variables d'environnement, hors GitHub :

- DECLIC_MP3_DIR : chemin réel du dossier MP3 visible depuis le chroot Debian. Le serveur ne lit aucun autre dossier.
- DECLIC_GEMINI_KEY : clé d'un projet Google AI Studio **sans facturation activée**.
- DECLIC_GEMINI_FREE_ONLY=true : confirmation explicite que la clé appartient à ce projet sans facturation. L'application ne peut pas vérifier la facturation Google elle-même.
- DECLIC_GEMINI_MODEL : facultatif, par défaut gemini-3.1-flash-lite.

L'IA est désactivée sans clé et confirmation. Pas de repli payant, pas de recherche Google facturable, 10 appels maximum par jour et 25 titres par appel, aucune relance automatique après erreur. Seuls artiste, titre et année sont envoyés à Gemini. Les dates proposées par les tags MP3 ou l'IA sont à confirmer avant d'intégrer la frise. Les tags sont restreints aux catégories existantes. Les titres du catalogue d'origine ne sont jamais reclassés par l'IA.

L'analyse MP3 lit les tags titre/artiste, ne modifie aucun fichier, saute les liens symboliques et signale les métadonnées manquantes. La lecture locale génère un extrait MP3 de 30 secondes. Aucune musique n'est envoyée à Cloudflare ni à Gemini. Le serveur doit rester sur le réseau local de confiance. La recherche Deezer récupère le lien exact, la pochette et les métadonnées lorsqu’une seule version correspond ; les correspondances multiples restent à confirmer. Les dates de catalogue Deezer restent des propositions. MusicBrainz peut remplir automatiquement une année lorsque l’ISRC, le titre et l’artiste concordent et que la date de première sortie est sans ambiguïté. Les appels MusicBrainz sont espacés d’au moins 1,1 seconde.

L’enrichissement et le classement sont lancés après un import Deezer ou une analyse MP3, tant que l’assistant reste ouvert. Chaque passage traite au maximum 50 fiches Deezer et 250 fiches IA (dans les quotas configurés). Le bouton Enrichir et classer permet de reprendre. Les enrichissements automatiques conservent le point d’annulation précédent. La recherche conversationnelle, l'identification acoustique des fichiers sans tags, et les fournisseurs IA supplémentaires restent à développer.
