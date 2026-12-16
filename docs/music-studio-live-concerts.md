# Music Studio — Chantier 12 : Live & Concerts

## Utilisation
Dans Music Studio, ouvrir **Live & Concerts**. Les playlists intégrées sont calculées à chaque lecture du catalogue : Live & Concerts, concerts mythiques, performances incontournables, versions live célèbres, concerts acoustiques, festivals, duos sur scène, concerts historiques, performances TV, FR et international. Les sélections studio confirmées et acoustiques/unplugged sont également disponibles dans les jeux. Toutes les versions reste la bibliothèque complète. « Parcourir les lives A–Z » ouvre les filtres existants ; « Créer une sous-playlist intelligente » réutilise le moteur du chantier 11.

Une sélection éditoriale de 16 performances permet de lancer une recherche Deezer titre par titre. Ce sont des pistes documentées, pas des morceaux automatiquement importés ni des garanties d'extraits disponibles. Les catégories éditoriales ne sont déduites que lorsque les crédits, le titre et le marqueur de captation correspondent ; on peut compléter les catégories manuellement sur la fiche. Une bibliothèque sans versions live identifiées peut avoir des compteurs nuls : sélectionner les enregistrements à ajouter, ou scanner les MP3 locaux. Ne pas importer des concerts complets par défaut.

## Métadonnées et sécurité
- Type de version indépendant de l'identité de la composition : studio, live, acoustique, unplugged, réenregistrée, remix, reprise, duo/collaboration, remaster, instrumental, radio.
- Un titre seul ne prouve pas une version studio. Les indices explicites du titre/version/édition et les tags existants sont exploités. Acoustique n'est pas nécessairement live.
- Concert, tournée, date de performance, festival, lieu (dans Analyse & jeux), année originale, année/date de publication, album, ISRC, identifiants MusicBrainz d'enregistrement et d'œuvre. Les informations inconnues restent inconnues.
- Les imports et l'enrichissement ne doivent pas promouvoir la date d'une version distincte en année originale. Les dates historiques déjà enregistrées ne sont pas modifiées en masse ; les vérifier si besoin.
- L'association à une composition peut être proposée par titre de base et artiste, confirmée manuellement depuis Versions & reprises, ou documentée par un identifiant MusicBrainz d'œuvre commun (résultat de relation avec ISRC et enregistrement concordants). L'association n'est pas une fusion et ne valide pas une paire du jeu Reprises.
- La recherche MusicBrainz sépare les captations live des propositions de reprises ; elle réutilise le cache des relations. Ne jamais déduire une première version sur le seul titre. Une association manuelle est réversible ; un identifiant d'œuvre automatique peut être corrigé/protégé dans la fiche.
- Les enregistrements explicitement distincts ne sont pas regroupés automatiquement comme doublons. Les identifiants contradictoires restent à vérifier.
- Les jeux dédupliquent les enregistrements par identité de composition confirmée ou titre/artist normalisés. Les contrôles d'extraits et les prérequis historiques restent en place. Une version connue sans audio associé ne bascule pas silencieusement sur un extrait studio.
- Les anciennes fiches, protections, playlists et ressources restent en SQLite. Pas de modification des MP3, pas de nouveau service payant ni d'intervention Cloudflare.
- Repères audio existants conservés ; aucune détection des applaudissements, paroles parlées, solos ou refrains n'est simulée. La détection détaillée relève du chantier 13.

## Sources et licences
Les références éditoriales et liens sont dans `public/music-live-curation.js`. Sources : Queen Online, boutiques officielles Nirvana, Eric Clapton et AC/DC, Daft Punk (site officiel), Enfoirés (enfoiréthèque), archives Johnny Hallyday, MusicBrainz (Wembley, Téléphone, Mylène Farmer, Springsteen), Miles Davis (site officiel), discographie Goldman et Live à Paris. Aucun fichier audio, image de concert, texte de chanson ou flux vidéo ajouté. Deezer : utiliser uniquement les extraits effectivement proposés via l'API existante, sans téléchargement de titres complets. MusicBrainz : relation œuvre/enregistrement, requêtes espacées par le client existant ; consulter les conditions et licences avant tout nouveau réemploi massif : https://musicbrainz.org/doc/About/Data_License et https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting. Les ressources déjà existantes (Chromaprint/AcoustID, analyse locale) ne sont pas modifiées ; aucune clé payante requise.

## Tests
Tests unitaires et intégration SQLite : `node --test tests/music*.test.mjs`, y compris `tests/music-live.test.mjs`. Build : `node build.mjs`, `node --check dist/worker.mjs`. Test Chromium/API locale : `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/chemin/chromium node tests/browser-music-live.mjs` (Playwright facultatif pour le test, pas en production). Données Deezer de test simulées ; le service externe réel, les MP3 personnels, Batocera et l'usage en soirée restent à vérifier par l'utilisateur.

## Retour arrière
Le moteur utilise les tables et corrections existantes. Aucune migration destructive. Revenir au commit précédent rétablit l'interface et les règles de sélection précédentes ; sauvegarder la base locale avant toute mise à jour ou retour arrière. Les nouveaux champs restent dans les corrections persistantes. Ne pas réinitialiser la bibliothèque.

### Résultat de recette
- Suite générale après correction de l'ancienne attente `other` vers `rerecorded` : **324 tests réussis, 0 échec**, Node 24, 107,7 s.
- Dernier scénario d'import de playlist ajouté après le démarrage de cette suite : 5/5 tests spécifiques Live & Concerts réussis (il n'est pas compté dans les 324).
- Chromium 158, viewport 1440 × 900 : import simulé via API, filtre Live A–Z, correction d'une fiche, catégories et dates, création d'une sous-playlist : réussite. La disponibilité réelle des extraits et l'installation Batocera restent à vérifier.
