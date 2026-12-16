# Music Studio · Albums, pochettes et affiches

Ouvrir **Albums**, **Films et séries** ou **Ressources à vérifier** dans Music Studio. Les onglets **Album & pochette** et **Cinéma / TV** d’une fiche musicale donnent accès aux mêmes références. Une édition identifiée reçoit une pochette commune. Depuis une chanson, choisir une exception individuelle si nécessaire. Pour ajouter une image, sélectionner un fichier, le déposer ou coller son lien HTTPS, puis prévisualiser et valider.

Une édition MusicBrainz, un identifiant d’album Deezer ou la combinaison documentée titre, artiste d’album, année d’édition, type de parution et version permet le regroupement. Avec des données incomplètes, la fiche reste à confirmer. L’année de l’œuvre et l’année de l’édition sont indépendantes de l’année musicale utilisée par la Frise. Les titres ne sont jamais ajoutés à partir de la seule présence d’un album.

Les nouvelles corrections de références et d’associations sont historisées. Le panneau **Historique des ressources** permet de restaurer la dernière modification. L’historique d’une exception individuelle reste dans la fiche musicale. Les affiches déjà référencées dans l’ancien registre restent utilisables. TMDB demeure facultatif et son jeton peut être saisi dans l’outil d’affiches existant.

## Stockage et retour arrière

L’import d’image utilise FFmpeg dans Debian, déjà utilisé par Music Studio pour les MP3. Formats d’entrée JPEG, PNG et WebP, limite 8 Mio et 24 mégapixels. Les images validées sont servies en JPEG avec une version allant jusqu’à 1 600 px et une miniature de 320 px. La même image importée plusieurs fois partage la même adresse. L’application crée les fichiers d’image dans `music-resources/` sous `DECLIC_DATA_DIR`. Les associations et leur historique sont dans la SQLite animateur existante. Les fichiers MP3 sont ouverts en lecture par les outils d’analyse.

Pour sauvegarder ou transférer la bibliothèque, arrêter proprement l’application puis sauvegarder le répertoire `DECLIC_DATA_DIR` en entier. Restaurer ce répertoire application arrêtée. Un retour au code précédent laisse les fichiers et tables ajoutés sur disque. Réinstaller cette version pour retrouver l’interface des nouvelles ressources. Aucun script de suppression n’est nécessaire.

## Recherche et sources

- Une recherche est déclenchée par l’animateur. Les échecs définitifs sont mémorisés. Les erreurs temporaires sont différées d’une heure. Une recherche forcée reste disponible depuis une fiche de ressource.
- Les pochettes exploitent les références locales, les images incorporées, Deezer et la référence d’édition de Cover Art Archive. MusicBrainz Picard distingue les images d’édition de celles du groupe de parutions. [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive/API)
- La recherche d’affiches réutilise TVmaze, Wikidata, Wikimedia Commons et, avec un jeton facultatif, TMDB. La recherche TMDB utilise le français. Ce produit utilise l’API TMDB sans être approuvé ni certifié par TMDB. Les conditions d’attribution et la licence de l’image s’appliquent aux visuels conservés localement. [TMDB](https://developer.themoviedb.org/docs/faq) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reuse)
- La recherche par ressource reprend l’approche du mode ciblé de Beets. Discogs ne constitue pas une dépendance d’exécution. [Beets FetchArt](https://beets.readthedocs.io/en/latest/plugins/fetchart.html)

## Choix techniques et validation

Picard distingue les images d’une édition de celles d’un groupe de parutions. Jellyfin fournit un exemple de rangement de la pochette au niveau de l’album et de recours à la pochette incorporée. MusicBee fournit un écran d’administration des illustrations d’album. Le traitement d’images utilise FFmpeg dans Debian pour conserver la même dépendance que l’analyse audio sur la tour Batocera. [Picard](https://picard-docs.musicbrainz.org/en/latest/config/options_cover.html) · [Jellyfin](https://jellyfin.org/docs/general/server/media/music/) · [MusicBee](https://getmusicbee.com/forum/index.php?topic=44088.0) · [Sharp](https://sharp.pixelplumbing.com/install/)

La suite Node et les parcours Chromium ont couvert les fiches existantes, le tableau de bord, l’import local et le partage par édition. L’inventaire HTTP local a répondu en 486 ms sur un catalogue contenant plus de 5 000 chansons, dans l’environnement de développement. Les cas de réponse des fournisseurs sont testés avec des réponses simulées. L’essai réel de téléchargement HTTPS a été limité par la résolution DNS de l’environnement de test. L’installation Batocera et l’affichage sur la TV physique restent à valider.

Le scénario HTTPS se rejoue avec `node --experimental-test-module-mocks --test tests/music-resource-link.integration.mjs`. Il vérifie la redirection, la prévisualisation, puis la publication d’une image locale après confirmation. Le scénario simule le transport réseau et a aussi été exécuté avec une image téléchargée depuis Wikimedia Commons par le proxy de développement. La connexion DNS directe de Node au site public reste à confirmer sur un réseau qui l’autorise.
