# Reprise de la mission

## 2 janvier 2027 — Détection ciblée des bandes originales et affiches

Base show-experience e7a87b2. Reconnaissance des libellés de bandes originales explicites, rapprochement strict titre/type/année via TMDB, TVmaze ou OMDb, cache de session par œuvre et proposition manuelle si ambiguë. La découverte d'une œuvre issue de l'album ajoute le contrôle d'affiche à la même file ; l'association est persistée dans l'overlay de vérification, invalidée si l'album/année change et protégée par les corrections manuelles. Aucun appel de recherche musicale ou cinéma réel pendant les tests, aucune modification du catalogue ni des déploiements.

Node 22.24.0 : 24/24 tests ciblés, npm ci --omit=dev réussi, 265 fichiers syntaxiques, compilation locale et 495/495 tests via npm run check ; npm run audit:local : 0 vulnérabilité. Les tests navigateur sont à exécuter sur GitHub pour ce lot. Sur le lot e7a87b2, le workflow 53275159169 a validé check et les deux recettes Music Studio Chromium, mais échoue ensuite sur l'attente du QR TV dans browser-host-preparation.mjs:72 ; pas de diagnostic confirmé à ce stade. Prochaines actions : isoler le problème QR, améliorer preuve original/reprise et vérifier le comportement des fournisseurs cinéma avec une sélection réelle réduite sur Windows/Batocera. Les chansons sans crédit cinéma explicite nécessitent encore une source indépendante ou une confirmation manuelle.

## 2 janvier 2027 — Stabilisation du moteur de Music Studio

Base show-experience 2f2a186. Mode manquant commun aux fiches et aux imports, Deezer prioritaire, report persistant des champs limités par MusicBrainz et reprise automatique. Associations cinéma vérifiées réutilisées sans annuler les rejets éditoriaux ni les choix manuels. Ajout contrôlé d’une fiche liée sur preuve ISRC concordante, sans doublon ni expansion récursive. Confirmation du sens original/reprise encore manuelle. Test navigateur OMDb corrigé (trois fournisseurs). Aucune migration, aucune modification du catalogue ni des déploiements.

Contrôles sur Node 22.24.0 : npm ci --omit=dev réussi ; npm run check : 265 fichiers syntaxiques, compilation locale et 492/492 tests réussis ; npm run audit:local : 0 vulnérabilité. Recettes de non-régression incluant SQLite, reprise différée et crédits cinéma. Chromium local indisponible (binaire absent ; téléchargement refusé), recette navigateur confiée au workflow GitHub. Aucun appel de recherche musicale de production. Prochaines étapes : validation du workflow et essai réel Windows/Batocera, détection des films encore inconnus, preuve du véritable original ; karaoké à traiter séparément.

## 1er janvier 2027 — Invitations Windows

Base show-experience 9f74c4d. Le QR TV et le lien copié annoncent l’adresse IPv4 privée du PC et le port de la partie, sans changer l’origine de la régie. Aucun QR de boucle locale n’est généré si le réseau est indisponible. Les origines déjà accessibles (Batocera, réseau local) restent inchangées. Voir INSTALLATION-MAINTENANCE.md et RAPPORT-TESTS.md. 485 tests généraux réussis avant intégration du changement de régie 0e2e0e0 ; 30 contrôles ciblés et compilation réussis après intégration. Essai Windows et téléphone sur réseau privé à réaliser après mise à jour. Aucun changement de catalogue ni du pare-feu.

## 1er janvier 2027 — Préparation des huit jeux musicaux

Base show-experience 9f74c4d. Les huit modes musicaux disposent de la vérification annulable. Chromium a validé annulation puis ouverture sur données fictives. À confirmer sur le poste animateur avec son catalogue habituel.

## 1er janvier 2027 — Préparation du Tyrolien

Base show-experience 88b4805. La régie permet de suivre et d’annuler la préparation du Tyrolien. Les extraits bloqués sont écartés. Le contrôle de lancement accepte les listes courtes compatibles avec le QCM. Le test avec une source simulée qui ne répond pas a réussi. Le poste animateur réel reste à vérifier.

## 1er janvier 2027 — Bonus du Maillon faible

Base show-experience 443c7d9. Le Maillon faible récompense les séries gardées à risque. Six bonnes réponses du premier cycle sans banque valent 945 points contre 630 si le joueur sécurise après chaque extrait. Les vérifications locales passent. Reste à apprécier ce barème en soirée sur téléphone réel.

## 1er janvier 2027 — Fin du Tyrolien par élimination

Base show-experience 0f3e2f3. Deux causes possibles de fin prématurée corrigées, sans accès à la partie signalée. La vingtième manche n’entraîne plus de départage. Le serveur remélange la sélection préparée à son épuisement. Les dix simulations à deux à six équipes ont abouti après élimination, avec et sans attaque. Voir le rapport de tests pour les contrôles techniques. Prochaine vérification sur le matériel de soirée.

## 1er janvier 2027 — Sources musicales et Tyrolien

Base show-experience 6f1abd4. Choix de la source musicale dans la régie et montée collective du Tyrolien. Les données de production sont intactes. À observer sur le matériel de soirée avec les fichiers locaux de l’animateur.

## 1er janvier 2027 — Music Studio, sources de secours

Base show-experience a5a8537. Résultats indépendants conservés malgré la temporisation MusicBrainz, date d’édition Deezer proposée sans écraser l’année originale, OMDb facultatif pour les affiches (clé locale non commerciale, liens disponibles dans les métadonnées). Aucune requête de catalogue réel, aucun appel IA. Voir docs/music-studio.md.

Node 24, données temporaires. npm ci --omit=dev et audit:local réussis (0 vulnérabilité). Check général : 260 fichiers, compilation OK, 472/473 tests ; le gestionnaire Windows échouait car le dossier de test reconstruit sans .git ne pouvait lire la révision. Après création d’une révision de test locale et le dernier ajustement de date Deezer, 40/40 tests ciblés (dont le gestionnaire Windows) réussis. Pas de test réseau OMDb réel ni de recette sur Windows physique. Prochaine action : configurer une clé volontairement et vérifier quelques affiches sur la machine utilisateur ; la récupération audio externe supplémentaire reste à étudier.

## 1er janvier 2027 — Retrait des buzzers USB

Base show-experience 758ea47. Les buzzers USB ont été retirés. QCM et buzzer tactile du Blind Test conservés. 471 tests réussis, contrôle en navigateur réussi. Prochaine vérification sur téléphones physiques après mise à jour.

## 1er janvier 2027 — Réponses au clic

Base show-experience e483869. Blind Test et Tyrolien passent au QCM pour les anciens réglages écrits. Sélecteur et aide actualisés. 470 tests réussis. À vérifier sur téléphones physiques après mise à jour.

## 1er janvier 2027 — Music Studio

Base show-experience 691791b. Réimport et synchronisation des fiches incomplètes, affiches du cache, détail par champ, reprise MusicBrainz, import JSON par lots automatiques et conversion locale WAV/FLAC sur fiche. Voir docs/music-studio.md. Aucun fournisseur audio externe supplémentaire.

Node 24, données isolées. npm ci --omit=dev, audit sans vulnérabilité, check 464/464 après correction de l’export incompatible avec les tests VM. Chromium solo-studio validé après un premier délai dépassé à l’enregistrement. Import navigateur de 466 propositions dans un fichier, 19 lots appliqués, réponses Deezer simulées (HTTP 403 en accès direct). 123 références d’affiche sur 5 475 lignes de qualité intégrées, cohérence liste/fiche vérifiée sur Amicalement vôtre, sans contrôle réseau des images. Prochaine recette sur Windows avec la playlist de 322 titres, puis Batocera. Vérifier les médias effectivement disponibles et les cas ambigus.

## 1er janvier 2027 — Tyrolien

Base show-experience 691791b. La montée dépend du temps moyen des équipes en faute. Règles, régie et démo alignées. 464 tests réussis, audit sans vulnérabilité. Prochain essai sur TV et téléphones avec la version mise à jour.

## 31 décembre 2026 — Onglet Sans MP3

Base show-experience 349fe09. Le compteur suit les filtres et distingue le fichier local de l’extrait. Le MP3 et les paroles restent facultatifs pour le statut de la bibliothèque. Aucun changement de données. Six tests ciblés réussis, parcours Chromium solo-studio validé avec import de silence, filtre sur playlist et extrait simulé vérifié séparément. Reste à contrôler la bibliothèque personnalisée sur la machine de soirée.

## 31 décembre 2026 — Karaoké autonome

show-experience, base 2d17798, code testé c45aba9. Karaoké autonome accessible depuis le sélecteur avec TV dédiée, essai privé et file participative. Voir RAPPORT-TESTS pour le délai dépassé puis validé isolément. Prochaine recette sur Wi-Fi réel avec MP3 et paroles validés, son en régie. Aucune migration.

## 31 décembre 2026 — Music Studio

Base show-experience 1489533. Améliorations dans music-workspace et music-desk, moteur de vérification, import et traitements persistants. Voir RAPPORT-TESTS et [le guide](../music-studio.md). Suite sur Windows et Batocera, comparer un échantillon de fiches réelles avant et après vérification, contrôler les rapprochements et l’écoute. Aucune migration ni modification du catalogue personnel.

## 31 décembre 2026 — Modes, préparation, jeux et scores

Base show-experience 890821f. Quatre parcours de régie, vérification par étapes, prélecture du prochain catalogue programmé, repères des huit jeux et distinction entre score du jeu et points de soirée. 455 tests réussis, voir RAPPORT-TESTS.md. Mesurer les temps sur Batocera et vérifier les téléphones en salle.

## 31 décembre 2026 — Régie en direct

Base show-experience 8e0e203. Bandeau de régie privé et commentaires locaux pendant les extraits. Voir F30 et RAPPORT-TESTS.md. À vérifier en salle avec plusieurs téléphones et le son TV.

## Mode individuel en régie — 30 décembre 2026

Base show-experience 530e48c. Mode actif explicite, anciennes équipes masquées en individuel et textes du Tyrolien adaptés. Aucun changement de calcul des scores. Contrôles réussis sur la correction principale (451 tests, audit local et parcours Chromium de préparation avec rechargement). Mention complémentaire du téléphone partagé contrôlée en syntaxe. À confirmer sur les appareils de salle.

## Grand Soir en partie — 29 décembre 2026

Base show-experience fa5e3d6. Les huit décors du Laboratoire sont reliés à la régie et à la TV. Sept ouvertures audio locales avec fondu et arrêt au départ du morceau. Le Tyrolien garde sa signature alpine et utilise les six illustrations en jeu. Conserver les fichiers public/lab et public/tyrolien-art dans la distribution. Voir RAPPORT-TESTS.md et docs/tyrolien-plateau-tv.md. À contrôler en salle sur Batocera avec le son TV et les vrais extraits.

## Régie, Tyrolien et Reprises — 29 décembre 2026

Base show-experience c40d636. Voir REGIE-STATISTIQUES-TV.md pour les cinq corrections. Node 24, dépendances d’exécution installées, compilation réussie et audit local sans vulnérabilité signalée. Contrôle général sur 449 tests, 447 réussites, délai serveur dépassé puis succès isolé en 32,8 s, ancienne attente sans bonus mise à jour pour la quatrième première place sans montée directe. Tests ciblés finaux 39/39. Chromium 131, deux participants simulés, révélation en automatique, sélection sans playlist, deux versions et maintien du verdict vérifiés avec sons témoins. Parcours équipes puis individuel testé sur la base précédente 9444f0e. À vérifier sur installation réelle avec les extraits du catalogue et la sortie TV.

## Music Studio — 29 décembre 2026

Révision testée 3a93bfd sur show-experience. Réparation Deezer et recherche des reprises documentées dans ARCHITECTURE.md. Tests ciblés 5/5 puis npm run check 447/447, audit:local sans vulnérabilité signalée sous Node 24. Services simulés, aucune donnée réelle modifiée. À vérifier sur installation locale avec playlist réelle, écoute et affichage des propositions.

## Installation Windows x64 — 29 décembre 2026

Version 2.0, show-experience 36228d5. [Exécution Windows réussie](https://github.com/tommcol/declic-party/actions/runs/52509700633), archive GitHub 18139369015. Le premier essai 1add238 omettait le dépôt Git masqué. Jeu, Node 22, npm, Git et outils audio embarqués. Neuf tests ciblés réussis. Installation silencieuse avec ancien lanceur seul, seconde installation avec conservation du fichier témoin, copie Git propre, démarrage par raccourci avec PATH limité, console 3099, pages 3101 et 3102 et arrêt confirmés. Ouverture automatique du navigateur désactivée pendant la recette. PC de Thomas et médias personnels non testés. Voir docs/INSTALLATION-MAINTENANCE.md.
Contrôles annexes sur Linux, audit sans vulnérabilité signalée et test local-server réussi isolément après échec en groupe. Test navigateur browser-rehearsal.mjs ligne 67 à actualiser séparément, six commandes plus une aide au micro pendant les règles.

## Règles des huit jeux — 29 décembre 2026

Base show-experience f5f5a47. Démonstration synchronisée facultative, récapitulatif permanent et départ manuel. Voir docs/REGIE-STATISTIQUES-TV.md. Vérifications sur Node 24, 436 tests réussis sur 437 en groupe, le test local-server.test.mjs dépassant 34 secondes a réussi isolément en 29,8 secondes. Audit local sans vulnérabilité signalée. Après correction du rafraîchissement de la régie, contrôle syntaxique et essai Chromium du Tyrolien avec rassemblement, pause, rôle TV, reprise sur mobile, fin de démo et départ manuel réussis. Essais sur matériel réel à faire.

## Parcours animateur Grand Soir — 29 décembre 2026

Base show-experience 9c17df0. Accueil, salon avec TV et cartoucheur, huit affiches, format, musique (union ou croisement), équipes, programme local, régies A/C et accès au programme depuis les résultats. Voir docs/REGIE-STATISTIQUES-TV.md. Pas de migration ni de modification des données musicales.

Node 24.24, npm ci --omit=dev, npm run check (435/435), audit local (0 vulnérabilité). Chromium 131 logiciel sur dossiers temporaires. Création et reprise, appairage du cartoucheur, fenêtre TV, programme, Tyrolien puis Blind test, bascule A/C et enchaînement automatique vérifiés. Préparation tactile émulée en 390 × 844 sans dépassement horizontal. Contrôler ensuite le son réel, la fluidité du retour TV et les gestes sur matériel Windows et Batocera. Aucune mesure de charge à 300 joueurs sur cette révision.

## Accueil, conduite et verdicts — 29 décembre 2026

Base show-experience 4df5eb5. Reprise prioritaire, accueil TV du dernier inscrit, avatar et confirmation mobile, verdict QCM, jauge et commandes de régie. Voir docs/REGIE-STATISTIQUES-TV.md. Recette navigateur alignée sur la clôture sans archive. Aucun changement de règles, de scores ni de catalogue.

Node 24.24, npm ci --omit=dev, npm run check 435/435 après relance (délai serveur dépassé pendant les tests simultanés), audit local 0 vulnérabilité. Chromium 131 sans accélération, Blind test deux joueurs, pause, reprise, podium, reconnexion et clôture OK. Contrôle complémentaire 320 × 568, avatar et verdicts opposés OK. Rendu TV logiciel très lent. Vérifier la fluidité et le son sur Batocera et Windows avec Node 22, puis la charge réelle.

## Enrichissement des fiches transféré vers Show Experience — 27 décembre 2026

Branche de référence unique show-experience, base e00687b. Transfert du correctif 2c268bf depuis music-studio, sans fusionner les branches : conservation des collaborations, des éditions ambiguës et des corrections de régie plus récentes. La chanson de référence reste inchangée dans le catalogue. Accès Deezer par ISRC, rapprochement suffixe radio avec preuve d’identité, détails d’édition et d’enregistrement, sélection prudente d’une édition originale, pochette locale et persistance d’un complément sur deux passes. Aucune modification du catalogue ni du fichier maître ; recette exclusivement sur une base SQLite temporaire. Référence de test : À 20 ans (Lorie), ISRC FR43U0200021. Deezer réel : EP A 20 Ans (2003-01-31), artiste Lorie, pop, radio, 200 s, pochette téléchargeable ; image CAA de Tendrement également téléchargée et décodée dans le dossier temporaire. MusicBrainz API HTTP 403 dans l’environnement de test, métadonnées de référence consultées sur ses pages publiques (première sortie 2002) et rejouées en simulation. Pas de lecture d’extrait ni de MP3. Tests ciblés 34/34 puis persistance en deux passes 9/9 après dernier changement ; contrôle général 426/426 avant ce dernier ajustement, audit npm 0 vulnérabilité. Contrôle préalable à la publication sur show-experience : 37/37 tests ciblés, 244 fichiers vérifiés, compilation locale OK, 435/435 tests généraux, audit npm 0 vulnérabilité (Node 24 de recette). À valider : requête MusicBrainz en direct et essai sur le poste Windows et sur Batocera de Thomas.


## Ergonomie de la régie et enchaînement des jeux — 27 décembre 2026

Show-experience, base 8c74f32. Correction des remarques de recette : univers TV conservé pendant les playlists, QR réservé à la TV, panneaux repliables, régie à la taille de la fenêtre, équipes simplifiées et choix individuel/équipes propre à chaque jeu, diagnostic musical non déclenché à chaque sélection, extrait suivant automatique après préparation audio, visibilité karaoké selon compatibilité. Voir [navigation](../navigation-soiree.md).

Recette Linux Node 24, données temporaires : 428 tests généraux réussis, compilation locale et audit sans vulnérabilité. Chromium : préparation, TV et QR, passage au suivant sur Blind test, Pochettes (deux modes), Frise, Bingo, Maillon faible et Dernier survivant ; gestion des erreurs audio Tyrolien/Frise. La recette ciblée confirme zéro requête de diagnostic ou d’extrait à la sélection d’une playlist, mode individuel après Tyrolien en équipes et occupation de la régie à 1280 × 720, 1440 × 900 et 1920 × 1080. Répétition avec dix figurants, reconnexion, résultats, séparation des soirées, cartoucheur et parcours clavier réussis. Audio de recette synthétique. Installation Windows/Batocera et fournisseurs réels non vérifiés ; prochaine étape mise à jour et essai sur le matériel de Thomas. Aucun déploiement Cloudflare.

## Music Studio autonome — 27 décembre 2026

Show-experience, base 4326223. Bibliothèque centrale, fenêtres compactes, fiche unique, images séparées, MP3 et karaoké, import Deezer dédupliqué, playlists, catalogue et réglages. Anciennes destinations retirées ; sélecteur des jeux conservé sans ouvrir l'ancien éditeur. Migration de file : anciennes demandes suspendues, mode manuel, demandes explicites limitées à la sélection, arrêt des anciennes vérifications manuelles orphelines. MusicBrainz prioritaire, erreurs de fournisseurs isolées. Recette Chromium 1280 × 720 et 1920 × 1080 avec données temporaires : suppression/restauration, 9 références exactes, clés fictives, images locales, MP3 silencieux et paroles de recette, réglages et solo. Deezer simulé pour la recette navigateur ; import réel SQLite testé avec métadonnées fictives. Aucun test de disponibilité des fournisseurs distants ni accès aux données installées de Thomas.

## Music Studio : suppression, compteurs et reprise — 27 décembre 2026

Branche show-experience, base a675079. Retrait réversible individuel/groupé et confirmation, réintégration par Titres exclus, protection pendant une soirée pour la nouvelle action, préservation des corrections, des ressources et des clés. Périmètres figés sur les titres actifs, distinction titres/contrôles dans le même panneau, déduplication des demandes bibliothèque recouvrantes. Après trois erreurs temporaires, délai de cinq minutes et reprise automatique persistante sans annuler une pause manuelle. Les champs déjà en échec conservent leur délai individuel. Recette Chromium 1280 × 720 et 1920 × 1080, suppression annulée/confirmée, retrait groupé, réintégration, filtres, sélection et clés fictives réussis ; audit npm sans vulnérabilité. Tests dans des dossiers temporaires, sans toucher à l’installation réelle.

## Recherche multi-artistes et bibliothèque fixe — 27 décembre 2026

Show-experience, base 942cd89. Correction des jointures d’artistes et invités Deezer, recherche MusicBrainz par crédits séparés, rapprochement par ISRC commun sur des éditions distinctes, propositions de pochettes sans remplacement arbitraire. Le test direct des métadonnées Deezer pour 7 Seconds (Youssou N’Dour & Neneh Cherry) a retrouvé cinq éditions, ISRC USSM10021897, référence retenue 70775725, extrait et pochette annoncés. L’API MusicBrainz a répondu HTTP 403 depuis cet environnement ; la fiche de parution publique existe et les cas MusicBrainz sont testés par simulation. Aucun extrait externe téléchargé pour cette recette.

La bibliothèque fixe conserve recherche, commandes, en-têtes, lecteur, pagination et résumé des traitements ; les résultats détaillés sont accessibles depuis le suivi, avec comparaison des éditions dans la fiche. Tests Chromium 1280 × 720 et 1920 × 1080 et parcours filtres et solo réussis ; 423 tests généraux réussis, compilation locale et audit sans vulnérabilité. Données de test temporaires uniquement. Prochaine recette : relancer le titre sur l’installation locale, vérifier l’écoute et choisir la pochette de l’édition voulue.

## Music Studio intégré à Show Experience — 27 décembre 2026

Intégration demandée pour la recette sur l’application installée. Show Experience (base 7595cbf) était ancêtre de music-studio (d2acdd5) : intégration directe sans conflit, consignes de branche show-experience restaurées. La branche de laboratoire reste disponible.

Recette de la version intégrée : 420 tests réussis, 240 fichiers syntaxiquement vérifiés, compilation locale OK, audit npm sans vulnérabilité. Parcours Chromium solo/studio (dont création et désactivation des clés fictives) et filtres de la bibliothèque réussis. Une copie de test créée avec l’ancienne version puis ouverte par la nouvelle a conservé 5 521 titres, une correction protégée, son historique et une playlist personnalisée. Node 24.24.0 sous Linux ; clés réelles et recette sur Windows/Batocera restent à vérifier.

Pour tester sur l’installation locale : fermer la soirée et les traitements, rechercher et installer la mise à jour show-experience avec le gestionnaire habituel (sauvegarde automatique), puis ouvrir Music Studio. Aucun déploiement Cloudflare ni accès aux données de production.

## MusicBrainz prioritaire et configuration API — 26 décembre 2026

Branche music-studio, base d788f1c. MusicBrainz est consulté avant Deezer pour les métadonnées ; un ISRC indépendant peut confirmer une proposition. Les données validées et les références d’édition restent protégées. Bouton Clés API dans la bibliothèque : AcoustID et TMDB, réglages locaux masqués, désactivation individuelle, sans redémarrage. Voir le [guide](../music-studio.md).

Recette : 420 tests réussis, compilation locale OK, audit npm sans vulnérabilité. Parcours Chromium à 1280 × 720 : enregistrement, réouverture et désactivation de clés fictives réussis. Les clés réelles et les services en direct restent à valider sur l’installation de Thomas. Aucun changement sur show-experience.

## Vérification multi-sources — 26 décembre 2026

Branche music-studio, base d05b965. Vérification enrichie par MusicBrainz (identité/année/album), Cover Art Archive (édition concordante), empreintes Chromaprint + AcoustID, TMDB et Wikidata/Wikimedia (affiches et noms français proposés), LRCLIB avec autorisation. Cache borné et limitations de débit. Les validations manuelles sont conservées. Voir le [guide](../music-studio.md).

Recette : 413 tests généraux réussis, puis 33 tests ciblés après les derniers ajustements ; compilation locale OK ; audit npm sans vulnérabilité signalée. Tests avec données de test et réponses simulées, sans appel aux services avec les clés de production. Prochaine recette : configuration facultative AcoustID/TMDB et test sur Windows/Batocera avec les données réelles.

## 26 décembre 2026 — Branche dédiée music-studio

Base 7595cbf, arbre testé 63ef470 avant cette note. La bibliothèque est l’entrée du studio. Les anciens outils restent dans Plus. Voir [le guide du studio](../music-studio.md) pour les filtres, statuts, playlists, imports MP3, karaoké et recadrage des visuels.

Contrôles sur données temporaires sous Linux, Node 24 et Chromium. 408 tests réussis, aucune vulnérabilité signalée par audit:local. Parcours browser-solo-studio et contrôle de création puis filtrage d’une playlist réussis. Essais complémentaires à 1280 × 720 sur la bibliothèque, l’import et la lecture d’un MP3 de test et le recadrage d’une affiche. Aucune migration de production.

Prochaine recette sur Windows et Batocera avec le catalogue réel. Contrôler les services distants et les suggestions de titres français. Les publicités utilisent des images fournies manuellement. Aucun déploiement sur show-experience.

## Suivi antérieur

- Dépôt `tommcol/declic-party`, branche `show-experience`.
- Dernier commit de réalisation `0dbd5d8b16f0d38f7cc01ede4cdfac0f43920638`. Les commits de recette suivants sont visibles dans le journal Git.
- Dernières exigences traitées F03, F21, F35 et F48. Les écarts E01 à E07 ont des corrections et recettes automatisées. E08 reste soumis à validation utilisateur. Lot 2 : campagne automatisée terminée sur l’environnement de test. Validation physique et mesures par jeu sur Batocera ouvertes, avec protocole publié.
- Arrêt du Bingo à la première ligne vérifié dans Chromium. La régie propose deux actions distinctes, victoire à la première ligne ou fin générale du jeu.
- F19. L’annulation est disponible au Blind test, aux Pochettes, aux Reprises, au Cinéma musical et à la Frise, garde les scores des manches validées et archive l’incident. La relance avant révélation est testée côté serveur pour les manches sans buzzer. La relance du Blind test est également validée depuis la régie sous Chromium (6c1bc058). Le remplacement par un autre extrait et l’essai sur Batocera restent ouverts.
- La reprise de répétition restaure les figurants et les réponses au redémarrage, validée via WebSocket sur un Blind test mis en pause.
- Les figurants peuvent voter au Maillon faible et au Tyrolien. La recette serveur couvre les droits de vote, le dépouillement et son effet sur la partie.
- Écoute progressive du Blind test vérifiée avec figurants. Une réponse fausse au premier extrait peut être corrigée au deuxième et les points déjà acquis restent identiques.
- Le joker double du Blind test et les seize tirages du Bingo ont été vérifiés sur le serveur local. La couverture des métadonnées est mesurée. La fiabilité des versions et la disponibilité générale du fournisseur restent à vérifier.
- Pause sous rafale vérifiée via WebSocket. Huit envois pendant la pause sont refusés. Le chrono et la réponse acquise sont conservés. À la reprise, un autre joueur répond une fois et les deux réponses sont comptées au verdict.
- Recette lot 2 : 145 tests Node, huit scénarios Chromium et huit paliers simulés. À 300 figurants, 4 500 confirmations sur 15 manches, p95 de 233 ms, TV à 243,5 ms au maximum.
- P0 ouverts. Couverture des métadonnées, extraits fournisseur, incidents de tous les jeux, Wi-Fi physique et endurance, restauration réelle et protection de branche Actions.
- Matériel. Suivre la [mise à jour et le retour arrière Batocera](../../BATOCERA-VALIDATION.md). Lancer une soirée de répétition avec la régie, la TV, Android et iPhone. Tester une coupure réseau, un remplacement audio, un arrêt puis une reprise et la restauration d’une copie.
- Lot 3. La régie adapte sa consigne à la phase et au jeu. Les neuf univers passent les contrôles Chromium sur états injectés. Le parcours connecté régie, joueur et TV est réussi au Blind test. Les huit autres jeux passent la recette Chromium sur smartphone après rechargement en manche et après verdict. Les recettes humaines, d’accessibilité et sur matériel restent ouvertes. Voir RAPPORT-TESTS.md.
- Lot 4. Prototype complet des neuf idées dans docs/prototypes/lot-4.html. Participation après élimination intégrée au Dernier survivant et au Maillon faible. Huit décisions de mise en service restent ouvertes. Voir LOT-4.md.
- La branche historique contient toujours la tâche de synchronisation issue de main. Aucune fusion n’a été effectuée par cette mission.
- Dernière exigence traitée F35. Aperçu de diffusion nommé, navigation clavier et retour du focus vérifiés en navigateur. Quatre vues vérifiées par axe-core, avec éléments à contrôler visuellement. La recette humaine figure dans RAPPORT-TESTS.md. Reporter Batocera comme demandé.
- Pause, reprise et relance au clavier vérifiées au Blind test. Prochaine action logicielle. Vérifier les contrastes non conclusifs et étendre la recette clavier à la préparation et aux autres incidents de manche.
- Livraison. Voir BILAN-LIVRAISON.md pour les résultats, la capture TV, la répétition générale et le guide de mise à jour. La restauration SQLite sur une copie, le remplacement audio au Tyrolien et l’annulation au clavier ont été vérifiés en local. Batocera reste à tester.
- Préparation clavier du Tyrolien vérifiée jusqu’aux participants. Lancer la partie au clavier avec les équipes constituées et examiner les contrastes non conclusifs. Batocera reste reporté.
- Tyrolien TV. Retour au plateau illustré et aux personnages 2,5D, y compris en qualité Spectaculaire. Montée et chute vérifiées dans [Chromium](https://github.com/tommcol/declic-party/actions/runs/48727440920). La [répétition au clavier](https://github.com/tommcol/declic-party/actions/runs/48729734407) répartit trois figurants dans deux équipes puis lance la première manche avec les mélodies locales. La répétition physique sur Batocera reste ouverte.
- Roulette de catégories. La recette Chromium conserve le verdict sur la TV simulée le temps de vérifier le résultat au centre du jukebox. Elle laisse ensuite passer le tirage suivant et contrôle que la catégorie sélectionnée est bien reprise. Le serveur et le déroulement en partie n’ont pas été modifiés. [Campagne réussie](https://github.com/tommcol/declic-party/actions/runs/48730295305).
- Recherche de playlists en régie. Lorsqu’une mise à jour redessine l’étape Playlist, le champ garde le focus et la position du curseur ou la sélection. [Vérifié dans Chromium](https://github.com/tommcol/declic-party/actions/runs/48731424789) avec un quatrième participant qui rejoint la soirée pendant la saisie. Le test poursuit la recherche, répartit les participants en deux équipes et lance le Tyrolien au clavier.
- Validation à distance. Batocera, les téléphones physiques et le son de salle sont reportés à la demande du créateur et sortent du pourcentage du chantier logiciel.
- Incidents de manche. Le passage à l’extrait suivant est testé dans le moteur pour sept jeux, et la relance pour les Pochettes, les Reprises et la Frise écarte les réponses du premier essai. Chromium couvre désormais le passage à l’extrait suivant au Blind test après relance et annulation. Aucun score supplémentaire n’est enregistré pour les manches interrompues. Le Tyrolien dispose déjà de son scénario Chromium avec extrait illisible et remplacement. [Campagne complète](https://github.com/tommcol/declic-party/actions/runs/48742395648).
- Catalogue livré. L’initialisation du catalogue de référence donne 5 521 titres, dont 5 500 avec une année et 21 sans année. Chaque titre daté possède son rattachement à la playlist d’année correspondante. Ce contrôle porte sur les données du dépôt. L’exactitude éditoriale des dates et des versions et la disponibilité des extraits fournisseur restent à auditer.
- Audit des 21 titres sans année. Après vérification des éditions, 20 dates ont été ajoutées et le catalogue conserve ses 5 521 titres. Les 20 références datées sont présentes dans leurs playlists d’année. La fiche « Les Yeux de la mama » attribuée à Marc Lavoine reste sans date et mérite une validation du crédit. La version commercialisée trouvée est celle de Kendji Girac. [Sources et résultats de l’échantillon](CATALOGUE-AUDIT-DATES.md).
- Validation du correctif Deezer. L’échantillon complet de 21 références a été rejoué avec le moteur publié et les réponses réelles du fournisseur. 19 extraits ont été retrouvés contre 18 avant le correctif. J.J. Lionel reste sans extrait correspondant et le crédit Marc Lavoine reste à confirmer. Les 278 tests Node, la compilation et les scénarios Chromium du correctif ont réussi. [Campagne GitHub](https://github.com/tommcol/declic-party/actions/runs/48802098078).
- L’absence d’un extrait musical isolé ne bloque pas la suite du chantier, comme convenu avec le créateur. Le suivi des deux fiches reste dans l’audit du catalogue.
- Régie. Après « Passer l’extrait », le focus clavier rejoint le bouton de départ de la manche suivante. Chromium a exercé le passage et le départ avec Espace au Blind test. Le score officiel et les résultats des manches validées ont été préservés. [Test Chromium](https://github.com/tommcol/declic-party/actions/runs/48830010373/job/150141542561).
- Incidents en régie. Le scénario Chromium du Blind test est passé également pour La bonne pochette et Les Reprises. Il vérifie la relance au clavier, le refus sans perte des réponses, l’annulation, le passage à l’extrait suivant et la conservation de l’unique verdict officiel déjà validé. Les questions et pochettes sont synthétiques. Le scénario vérifie la régie et le serveur, avec le test d’extrait illisible déjà distinct pour la Frise et le Tyrolien. [Résultat Chromium](https://github.com/tommcol/declic-party/actions/runs/49221258085/job/151423178903).
- Frise collective. Chromium a validé depuis la régie la relance au clavier, l’annulation et le passage à l’extrait suivant avec cinq extraits audio synthétiques. Le test vérifie que le titre placé lors du verdict officiel et la chanson de départ restent sur la frise après les incidents, et que les réponses de l’essai relancé sont écartées. [Test réussi](https://github.com/tommcol/declic-party/actions/runs/49225605701/job/151437149318).
- Derniers incidents en régie. Le Bingo, le Maillon faible et Dernier survivant passent le test Chromium « Passer l’extrait » puis départ suivant au clavier. Le test vérifie les cartons cochés, le capital et les vies, ainsi que l’absence de score attribué au tirage interrompu. Les indispensables contrôles en navigateur couvrent maintenant les huit jeux actifs selon leurs commandes propres : relance, annulation et passage au Blind test, aux Pochettes, aux Reprises et à la Frise collective ; passage au Bingo, au Maillon faible et au Dernier survivant ; remplacement d’un extrait illisible au Tyrolien. [Scénario réussi](https://github.com/tommcol/declic-party/actions/runs/49228134780/job/151445359666).
- 26 décembre 2026 — Music Studio : transfert du catalogue IA v2 (base Git `da7c03b896cd26fb296e9948774880b2dbb33eb6` + modifications de cette livraison). Export complet (5 521 fiches de référence, 7 201 830 octets en JSON compact sur base temporaire vierge), enrichissement descriptif, liens de pochette/extrait existants, vérification des nouveaux identifiants Deezer par métadonnées, import sélectionné/transactionnel avec restauration ; v1 compatible. La base du dépôt ne contient pas les associations média de l’installation de Thomas. Tous les contrôles `npm ci --omit=dev`, `npm run check` (230 fichiers, compilation, 403/403 tests, aucun ignoré), `npm run audit:local` (0 vulnérabilité) réussis sous Node 24.24.0 ; les contrôles de fournisseur sont simulés, sans téléchargement d’extrait. Prochaine action : exporter le JSON depuis le Music Studio réel après mise à jour, soumettre les lots à l’IA, puis contrôler et importer ; disponibilité effective des médias et interface en navigateur/Batocera à valider. Voir [guide Music Studio](../music-studio.md).
- 26 décembre 2026 — Installation Windows (base `9da569b59edbb55235bfb1a7516244a2d4bb91f2`) : enrichissement de l’installateur existant, console Windows locale, démarrage/arrêt/redémarrage, journaux de session, GitHub, sauvegarde/restauration de la même révision après arrêt propre. Neuf tests ciblés réussis sous Linux Node 24.24.0, audit des dépendances sans vulnérabilité ; compilation Windows et installation sur PC à valider. Aucun script de service Batocera modifié. Voir [installation et maintenance](../INSTALLATION-MAINTENANCE.md).
- Contrôle général Windows : `npm run check` réussi (405/405, compilation et 234 fichiers syntaxiques) ; contrôle ciblé final 9/9 incluant l’arrêt supervisé. Vérifier le workflow Installateur Windows puis récupérer son artefact avant essai sur PC.

- 26 décembre 2026 — **Installateur Windows compilé avec succès** : révision `5a9dc9fe6c969e5137cbfa315358e45e3a31207a`. Neuf tests ciblés réussis sous Windows Node 22.24.0, syntaxe Windows PowerShell et compilation Inno Setup réussies après correction de l’apostrophe et de l’encodage. [Téléchargement de l’artefact](https://github.com/tommcol/declic-party/actions/runs/52003242373/artifacts/17933093546). Prochaine action : installer sur le PC de Thomas et vérifier en conditions réelles. L’installation Batocera n’a pas été modifiée.

## 29 décembre 2026 — Laboratoire, Le Tyrolien

Base show-experience fc24c86. Accueil à côté de Music Studio → /laboratoire.html. Démo scénarisée 39 s, quatre équipes virtuelles, calcul local par les fonctions pures de src/tyrolien.js. Aucune session ni écriture. Rendu Canvas dans alpine-scene.js, commandes et scénario dans laboratoire.js. Le plateau des parties reste inchangé. Voir RAPPORT-TESTS.md. Suite proposée après avis visuel de Thomas, vérifier sur Batocera et TV avant toute décision d’intégration.

## 29 décembre 2026 — Son, règles et Tyrolien V2

Base 59c55fa. Cartes de règles réduites aux pictogrammes et intitulés, détails à déplier sur téléphone, départ toujours piloté par la régie. Nouveaux effets locaux pour les jeux et le Laboratoire. Les quatre figurines retravaillées sont réservées au Laboratoire. Prochaine vérification sur enceintes et téléviseur de soirée. Voir RAPPORT-TESTS.md et docs/tyrolien-plateau-tv.md.

## 29 décembre 2026 — Laboratoire, huit jeux et six personnages

Base show-experience 92b236a. Le Laboratoire propose les huit démos hors soirée. public/studio-scene.js gère les sept nouveaux plateaux, alpine-demo.js calcule la simulation à deux à six équipes, alpine-scene.js dessine le Tyrolien. Médias locaux, chargement à la demande. Voir docs/tyrolien-plateau-tv.md et RAPPORT-TESTS.md. En attente de l’avis de Thomas sur les rendus et d’un essai sur TV avant intégration éventuelle dans les parties.

## 2 janvier 2027 — Music Studio : originaux et reprises

Base `82b69911fff66fc1a43254fcf79704710c9c44a7`, branche show-experience. Réutilisation des paires de référence existantes et confirmation automatique uniquement si identification et chronologie non ambiguës ; sinon proposition à vérifier. Deux fiches indépendantes, liens réciproques, enrichissement limité aux champs manquants, retrait manuel mémorisé. Voir [Music Studio](../music-studio.md). Test SQLite Je vole (Louane/Michel Sardou), sans fournisseur externe ni catalogue de production : 35 tests ciblés réussis, contrôle Node 22 complet 500/500. L’inventaire d’affiches GitHub du lot précédent (run 53276713250) a parcouru 327 références intégrées ; le déclenchement automatique est retiré dans ce lot, l’inventaire reste manuel. Prochaine étape : recette réelle ciblée sur Windows/Batocera et fournisseurs, sans recherche de masse ; les tests navigateur distants restent distincts.
