# Music Studio — Fiche musicale centralisée

Depuis une liste de titres, ouvrir **Fiche musicale**. Les commandes **Précédente** et **Suivante** suivent la sélection d’origine, y compris les filtres. Les outils de correction et les analyses locales sont accessibles depuis les sections de la fiche.

- L’identité distingue l’année originale, l’enregistrement et l’édition de l’album. L’année saisie pour Chronoscope garde la priorité. Sinon, une année originale renseignée alimente le catalogue. Une correction substantielle du titre ou du crédit exige de confirmer qu’il s’agit du même enregistrement.
- Avec **Album & pochette**, chercher sur Deezer, sélectionner un JPEG, PNG ou WebP, ou coller une URL HTTPS directe. Prévisualiser puis valider. Une image importée est redimensionnée dans le navigateur et conservée dans la base locale. Une URL directe reste dépendante de son hébergeur. La pochette protégée peut compléter les pistes sans image de la même édition MusicBrainz lorsque les pochettes validées concordent.
- Avec **Audio**, le MP3 local reste prioritaire. L’inspection Deezer compare les données disponibles avant confirmation. La fiche peut conserver le lien et les données de référence pour une version sans extrait. La confirmation ne recopie pas automatiquement les données Deezer dans l’identité musicale.
- Avec **Playlists**, les catégories du catalogue et les listes personnalisées et importées sont accessibles depuis la fiche. Une modification ajoute ou retire un lien individuel, y compris pour une liste définie par filtres.
- Les suggestions de versions MusicBrainz peuvent être refusées. La validation d’une paire pour le jeu Reprises utilise le parcours existant et permet de comparer et écouter les deux enregistrements depuis leurs fiches. La fiche affiche les titres de la même édition ou associés à une œuvre confirmée et les affiches disponibles dans le registre existant.
- L’analyse et les relevés locaux présentent uniquement les mesures disponibles. La consultation ne relance pas l’analyse. Les temps moyens et les statistiques des morceaux dépourvus de relevés restent indisponibles.

- Un contrôle peut être enregistré pour un champ précis, avec son état, sa date et sa source. Un contrôle seul ne change pas la donnée et figure dans l’historique de la fiche.

Dans **Versions & reprises**, **Chercher des extraits** affiche les éditions Deezer dont le titre et l’interprète correspondent à la suggestion. Chaque extrait s’ouvre dans le lecteur de préécoute. L’écoute ne confirme ni la relation ni le choix d’une édition.

## Conservation des données et retour arrière

L’identifiant de la chanson et le MP3 d’origine sont conservés. Les modifications utilisent les tables locales de corrections et d’historique. Une pochette importée et sa référence sont enregistrées dans la même transaction SQLite. Les anciennes pochettes restent disponibles pour restaurer une correction. Le verrou de révision protège l’enregistrement d’une fiche ouverte depuis une autre session.

Dans **Vérifications & historique**, **Restaurer la dernière modification** remet les valeurs et protections antérieures. **Déverrouiller** un champ rétablit sa valeur automatique. Pour un retour arrière du code, arrêter Déclic Party, garder une copie du dossier de données et annuler le commit de livraison sur GitHub. Les anciennes versions ignorent les nouveaux champs du catalogue local.

## Références techniques

- [Picard — variables d’origine, d’enregistrement et d’édition](https://picard-docs.musicbrainz.org/en/latest/variables/variables_basic.html) et [Discogs — master et versions](https://support.discogs.com/hc/en-us/articles/360005055493-Database-Guidelines-16-Master-Release) motivent l’identification séparée de l’édition.
- [Picard — Cover Art Archive](https://picard-docs.musicbrainz.org/en/v2.13/config/options_cover_art_providers.html) distingue l’image d’une édition de l’image représentative d’un groupe d’éditions.
- [Chromaprint — code et licence](https://github.com/acoustid/chromaprint/blob/master/LICENSE.md) et [beets — AcoustID](https://docs.beets.io/en/stable/plugins/chroma.html) documentent la reconnaissance par empreinte. Le chantier réutilise le moteur d’analyse FFmpeg et l’import déporté existants, sans intégrer de binaire ou de dépendance supplémentaire.
- Les références MusicBee, Mixxx, Picard et beets du chantier 02 restent documentées dans [la refonte ergonomique](music-studio-refonte-ux.md).
- [MediaMonkey — recherche de métadonnées](https://www.mediamonkey.com/wiki/WebHelp%3AGetting_Track_Information_from_the_Internet) et [MusicBee — outils de tags](https://musicbee.fandom.com/wiki/Tools_Menu) distinguent la recherche ciblée de la gestion des tags à l’échelle de la collection.
- [Rekordbox — manuel](https://cdn.rekordbox.com/files/20261125175011/rekordbox7.3.0_manual_EN.pdf#page=82) sépare les mesures BPM, le classement éditorial et les playlists. Dans Déclic Party, la difficulté estimée, les mesures du morceau et les résultats des joueurs restent des données distinctes.
- [Spotify — référence des titres](https://developer.spotify.com/personal/documentation/web-api/reference/get-track) et [Apple Music — attributs d’une chanson](https://developer.apple.com/documentation/applemusicapi/songs/attributes-data.dictionary?changes=l_9) servent de repères pour séparer les identifiants de fournisseur des attributs de la chanson. L’intégration active réutilise Deezer.

## Suite du chantier

L’import manuel et la mutualisation complète des affiches, la recherche d’images par identifiant d’édition, l’enrichissement multichamp par lien Deezer, la vérification permanente et les nouveaux jeux suivent leurs chantiers dédiés. La validation d’une édition MusicBrainz et celle d’une relation musicale demeurent des décisions éditoriales.
