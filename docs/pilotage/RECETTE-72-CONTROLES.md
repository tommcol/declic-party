# Contrôle de clôture fonctionnelle — 9 décembre 2026

Référence de départ : 364cd9fb785230bbb3571813d7e65bc844c1a4be. CI push [48251546222](https://github.com/tommcol/declic-party/actions/runs/48251546222), jobs check et tv-browser réussis, journal : 228 tests, 228 réussis, 0 échec, 0 ignoré. Compilation locale réussie sur CI ; le clone local dans Chat n'a pas pu être réalisé (DNS indisponible). Aucun test physique ni charge 300.

## Correction de périmètre
Le menu client proposait huit jeux, mais le serveur acceptait encore progressive et la roulette ne refusait que soundtrack. Les deux identifiants sont désormais exclus des nouvelles parties et des tirages ; aucune migration destructive des archives. Le mode d'écoute progressive du Blind test est conservé. Assertions HTTP et WebSocket ajoutées à tests/local-server.test.mjs. CI [48256513303](https://github.com/tommcol/declic-party/actions/runs/48256513303) réussie.

## Matrice des 72 contrôles de recette
NT = contrôle complet non attesté ; P = preuve partielle réussie sur données synthétiques ou test moteur, pas une recette complète ; OK = parcours complet attesté. Enregistrer le commit, le scénario, la preuve et le résultat. La présence d'un P ne garantit pas la validation en soirée. 
| Jeu | Démarrage | Règles | Audio | Réponses | Révélation | Auto | Passer | Fin | Rejouer |
|---|---|---|---|---|---|---|---|---|---|
| Blind test | P | P | P | P | P | P | P | P | P |
| Bingo musical | P | P | P | P | P | P | P | P | P |
| Frise musicale | P | P | P | P | P | P | P | P | P |
| La bonne pochette | P | P | P | P | P | P | P | P | P |
| Les reprises | P | P | P | P | P | P | P | P | P |
| Maillon faible | P | P | P | P | P | P | P | P | P |
| Dernier survivant | P | P | P | P | P | P | P | P | P |
| Le Tyrolien | P | P | P | P | P | P | P | P | P |

### Critères communs
Démarrage : configuration compatible, participants et playlist ; règles : texte cohérent avec moteur ; audio : MP3 local et repli Deezer, sortie TV ; réponses : confirmation, refus doublons et tardives, reconnexion ; révélation : bonne solution, scores cohérents ; auto : enchaînement jusqu'à fin ; passer : aucun point ni pénalité, rejet réponse obsolète ; fin : classement et bilan archivés ; rejouer : nouvelle sélection sans perte scores soirée.

### Preuves partielles existantes
- tests/rehearsal-games.test.mjs : huit jeux, réponses et révélation, vote alpine, reprise après arrêt Blind test ; scénarios actualisés pour Bingo QCM (40 titres, cartons 16, trois verdicts) et Maillon faible (six manches, vote, élimination et points hors compétition). CI de cette actualisation réussie ; le cycle de 40 tirages est couvert séparément par le test moteur.
- tests/bingo-40.test.mjs, tests/bingo-qcm.test.mjs, tests/second-session-rules.test.mjs : règles modernes testées unitairement, à compléter avec scénarios humains.
- tests/common-skip.test.mjs : passage Bingo, Maillon faible et Dernier survivant ; tests/competition-continuity.test.mjs et tests/evening-scores.test.mjs : continuité.
- tests/browser-tv-verdicts.mjs : rendu TV de scénarios synthétiques ; le cinéma archivé reste couvert pour compatibilité historique et ne compte pas dans les 72.
- tests/browser-player-reconnect.mjs, browser-post-elimination.mjs, browser-roulette.mjs, browser-rehearsal.mjs : présents dans le dépôt, pas explicitement appelés par le workflow check.yml à la référence de départ.
- Work : exécuter les parcours multi-appareils, vérification DOM et audio TV réel, charge 300, refonte graphique, animation 3D et analyse acoustique complexe. Ne pas rouvrir pochettes, décors, Cloudflare ou installation Batocera.

## État
Audit partiel, mission Chat non terminée. Aucun résultat de recette complète ne doit être déduit du nombre de tests unitaires. Le dossier [ressources artistiques et sonores](RESSOURCES-ARTISTIQUES-WORK.md) est publié : 100 candidats CC0 identifiés, écoute et intégration non réalisées. Corrections de répétition : 3a227e4, CI [48257309039](https://github.com/tommcol/declic-party/actions/runs/48257309039) réussie. Enrichissement des reprises : 69f78dd, CI réussie. Les autres corrections fonctionnelles et les parcours complets restent à examiner.

## Reprise suivante — 9 décembre
CI [48258029821](https://github.com/tommcol/declic-party/actions/runs/48258029821) (reprises) et [48258291629](https://github.com/tommcol/declic-party/actions/runs/48258291629) (Bingo QCM et Maillon faible moderne) réussies. Le dernier journal check confirme 229 tests réussis, aucun échec ni ignoré. Correction 46d3346 : confirmation de refus de réponse liée à l'identifiant de manche, état serveur renvoyé en cas de doublon, protection de la saisie écrite contre les doubles envois. Le scénario Chromium smartphone/reconnexion a été actualisé pour les huit jeux actifs, et intégré au workflow existant ; test écrit ajouté. Résultats de ces nouveaux commits non confirmés au moment de la publication. Les 72 parcours complets restent à attester.

## Preuves supplémentaires — reprise du 9 décembre
- [Job Chromium 148162434209](https://github.com/tommcol/declic-party/actions/runs/48263339337/job/148162434209) sur 6d44aa4 : les huit scénarios smartphone ont réussi (lancement avec questions synthétiques, réponse correcte, rechargement pendant la manche, confirmation conservée, révélation, rechargement après verdict, absence de débordement horizontal et arrêt manuel). Un scénario supplémentaire valide le Blind test écrit : double envoi bloqué, réponse partielle puis complétée. Cela justifie les P Démarrage, Réponses, Révélation et Fin ; pas une certification du choix des playlists, de l'audio ou des fins naturelles. Les P Règles reposent sur les trois étapes pédagogiques de chaque jeu testées dans la CI antérieure. Les trois P Passer reposent sur common-skip.test.mjs. Total : 43 preuves partielles et 29 contrôles sans preuve spécifique, aucun parcours complet certifié.
- CI globale 48263170627 et 48263339337 : échec du job check par double déclaration de la variable rejected dans le test local-server.test.mjs ; job Chromium réussi. Correction de la déclaration dans 5947f3a. CI de référence corrigée : [48263774416](https://github.com/tommcol/declic-party/actions/runs/48263774416), résultat définitif non confirmé au moment de la rédaction.
- 4feee15 : règles pédagogiques complétées et centralisées, mention de source MP3 locale distincte de Deezer. Nouveaux tests ajoutés. Pas de modification des règles moteur par ce commit.
- bb3eb149 : livraison concurrente de verdicts TV, conservée intacte ; elle descend de 5947f3a. Voir [document TV](TV-VERDICTS-GRAND-SOIR.md). Son état CI doit être contrôlé indépendamment.
- Aucun accès à l'installation Batocera, aucune action Cloudflare. Tests audio physique, charge, enchaînement automatique complet, passage de tous les jeux, nouvelle playlist et bilan final restent à terminer. Ne pas annoncer la fin de mission.

## Reprise fonctionnelle suivante — 9 décembre
- Les CI 48263774416, 48263900211, 48264057979 et 48264622099 sont réussies : correction serveur, verdicts TV, matrice et cérémonies.
- c5728ba : passer un premier extrait indisponible en restant au salon, sans empêcher l'initialisation des cartons/vies/frise ; passer une manche du Tyrolien ne fait pas progresser le numéro de manche. [Job check 148173030595](https://github.com/tommcol/declic-party/actions/runs/48266463049/job/148173030595) : 234 tests réussis, 0 échec. La CI complète a réussi. Le contrôle Passer obtient une preuve partielle dans les huit jeux, pas encore sur matériel réel.
- 2ac0897 : identifiant de tirage Bingo propre à chaque partie ; tests sur horloge simulée des huit cycles, 40 tirages Bingo, vote Maillon faible, fin naturelle, points et retour au salon. [Job check 148173652822](https://github.com/tommcol/declic-party/actions/runs/48266646313/job/148173652822) : les huit scénarios automatiques ont réussi, total 242/243 ; seule une assertion héritée attendant bingo-round-0 échoue, corrigée dans e191dbc. Le contrôle Auto obtient une preuve partielle pour les huit jeux : le chargement effectif des extraits et l'enchaînement dans le navigateur restent à vérifier.
- db3c050 : relance automatique après réception de l'état serveur à la reconnexion, protection contre un démarrage obsolète et les tentatives doublées ; tests de garde ajoutés. CI à contrôler, pas de test réel de perte réseau de la régie attesté à ce stade.
- ce917fe : lot de conduite de régie publié simultanément sur la même branche ; conservé, voir [document régie](REGIE-CONDUITE-GRAND-SOIR.md).
- Matrice : 56 contrôles avec preuve partielle, 16 sans preuve spécifique (audio et nouvelle playlist/rejeu), toujours zéro parcours complet certifié. Aucun déploiement Batocera ou Cloudflare.

## Roulette, rejeu et Music Studio — reprise du 9 décembre
- Les CI 48267117205 et 48267237741 ont réussi après la correction de l'ancienne assertion Bingo : 244 tests réussis, aucun échec ni ignoré. Le lot smartphone concurrent 0622ed4 a lui aussi passé sa CI (48268065657) et a été préservé lors de la publication.
- d6c8336 : filtrage des candidats aux roulettes par nombre de joueurs, nombre de titres et transversalité des playlists de la frise ; reprise automatique du tirage musical sans voix ; purge persistante de l'ancienne sélection, sans toucher aux favoris et aux scores. Les réglages de modes de tirage choisis par l'animateur restent inchangés. 5ca97a9 : import du helper de taille, intitulés solo à 8/5 jeux. Les CI intermédiaires ont échoué sur le navigateur car le nouveau module n'était pas inclus dans le bundle de ressources, corrigé dans cdcf332 avec assertion HTTP de livraison.
- [Run 48268905876](https://github.com/tommcol/declic-party/actions/runs/48268905876) : job check réussi, 248 tests, aucun échec ni ignoré ; étape Chromium smartphone/reconnexion réussie, incluant les huit nouveaux scénarios de rejeu (2d8b470). Le scénario vérifie le bouton rejouer, la purge du pool et des playlists, la conservation des favoris, la nouvelle sélection après rechargement, puis la préparation serveur avec questions synthétiques de cette playlist, nouveaux identifiants de partie, participants conservés, scores de manche remis à zéro, total soirée identique. Ce n'est pas une validation des extraits audio réels ni de la résolution complète d'une playlist. Dernière étape GPU en cours au moment de la rédaction.
- a429585 : Music Studio, verrouillage des corrections pendant la soirée et le traitement, protection de la navigation et des réponses de pagination concurrentes, pause après fichier en cours ; test unitaire des raisons de verrouillage ajouté. CI 48269141401 en cours lors de la rédaction. Moteur acoustique et MP3 inchangés.
- Matrice : 64/72 contrôles avec preuve partielle, 8 sans preuve spécifique audio bout en bout. Toujours aucun parcours intégral certifié. La prochaine priorité est l'audio accessible depuis Chat : tests locaux synthétiques FFmpeg/navigateur, distinction source locale/Deezer, pause/reprise et secours. Sortie réelle TV, données MP3 utilisateur, charge 300 et validation artistique avancée demeurent ouverts. Aucune intervention sur Batocera, Cloudflare ou main.

## Audio — reprise du 9 décembre
- Les CI 48268905876, 48269141401 et 48269404466 sont réussies : rejeu et Music Studio.
- 2ef5d06 : position de lecture alignée sur le temps serveur (incluant le cumul des pauses), arrêt à l'échéance de la manche, libération de la source Web Audio et protection des notifications de fin obsolètes. Tests unitaires de reprise et fin programmée ; CI 48272710884 réussie.
- 5b65678 : test Chromium réel du décodage WAV, de la lecture Web Audio, de la fin programmée, de la reprise à une position donnée, du silence et du fichier illisible ; CI 48272814484 réussie.
- d724ebc : les huit scénarios navigateur démarrent maintenant la manche par la régie (et non par injection de la commande play), avec des WAV de 30 secondes générés pour les tests. Les chemins locaux avec repère de coupe et les chemins Deezer sont vérifiés via interceptions HTTP : aucune requête Deezer réelle ni lecture de fichiers utilisateur. Le test Blind vérifie pause/reprise et la position audio. [CI 48273034843](https://github.com/tommcol/declic-party/actions/runs/48273034843) réussie, 251 tests sur 251 et huit lectures effectives Web Audio, sans erreur. Preuve partielle Audio pour chacun des huit jeux.
- 554e790 : scénario PC → TV → PC dans un même navigateur. CI 48273284879 : échec du dispositif de test Playwright avant le transfert (création de page dans un contexte implicite). Corrigé dans 9908019 par contexte explicite ; nouveau résultat à confirmer.
- 0348780 : la Frise avance d'abord vers l'état prêt avant de charger le titre suivant, utilise le pipeline audio/TV commun et offre la possibilité de passer un extrait indisponible. Test de l'identité de la demande ajouté. 9908019 active le scénario navigateur de secours sur le Tyrolien et l'étend à la Frise. CI 48273875767 en cours au moment de la rédaction.
- Matrice : 72/72 contrôles disposent désormais de preuves partielles. Aucun des 72 parcours n'est certifié intégralement : une simulation d'horloge, une source WAV interceptée et un navigateur sans matériel ne remplacent ni un vrai choix musical, ni une diffusion TV physique, ni une soirée complète. Vérifier les derniers jobs, puis transmettre les limites à Work sans rouvrir les chantiers validés. Aucun déploiement Batocera, Cloudflare ou main.

## Dernière vérification audio — 9 décembre
Les journaux des CI [48273875767](https://github.com/tommcol/declic-party/actions/runs/48273875767) et [48274057719](https://github.com/tommcol/declic-party/actions/runs/48274057719) confirment 252 tests serveur réussis, les huit parcours audio synthétiques, le transfert PC → TV → PC dans Chromium (position conservée, une seule source), et le remplacement sans pénalité au Tyrolien. Le job navigateur échoue ensuite sur le scénario Frise : les données de test ne comportent pas d'artiste, alors que le serveur exige cinq titres datés et une référence datée avec artiste. b0a515d corrige uniquement ces données de test, sans assouplir la validation du serveur. CI [48276980482](https://github.com/tommcol/declic-party/actions/runs/48276980482) en cours lors de la rédaction. La matrice conserve 72 P, 0 OK intégral. Voir [transmission Work](TRANSMISSION-WORK.md).

## Clôture de la mission Chat — 9 décembre 2026
Les exécutions [48276980482](https://github.com/tommcol/declic-party/actions/runs/48276980482) (b0a515d) et [48277241529](https://github.com/tommcol/declic-party/actions/runs/48277241529) (4df3906) sont toutes deux intégralement réussies (check et tv-browser). Journaux contrôlés : 252 tests, 252 réussis, zéro échec, zéro ignoré. Les deux exécutions confirment le transfert PC/TV/PC, le remplacement sans pénalité au Tyrolien et la récupération après extrait illisible dans la Frise. La correction des métadonnées de test a résolu le dernier échec. **MISSION CHAT TERMINÉE — TRANSMISSION À WORK.** La matrice conserve 72 preuves partielles, zéro recette intégrale certifiée. La clôture Chat n'est ni une certification physique ni une validation définitive du créateur. Les travaux complexes et les contrôles restants sont consignés dans [TRANSMISSION-WORK.md](TRANSMISSION-WORK.md). Aucune intervention sur Batocera, Cloudflare ou main.

## Essais de charge locaux — Work

Six jeux ont été mesurés à 300 joueurs simulés sur le serveur local : [Blind test](CHARGE-300-GRAND-SOIR.md), [Bingo](CHARGE-300-BINGO-COMPACT.md), [Frise collective et individuelle](CHARGE-300-FRISE.md), [La bonne pochette et Les reprises](CHARGE-300-POCHETTES-REPRISES.md), et [Dernier survivant](CHARGE-300-DERNIER-SURVIVANT.md). Les mesures complètent les preuves partielles sur les réponses, les verdicts et les fins de jeu. Aucun contrôle ne passe en recette intégrale sur cette seule base. Maillon faible et Tyrolien restent à mesurer.

[Maillon faible](CHARGE-300-MAILLON-FAIBLE.md) porte la couverture de charge à sept jeux sur huit. Le contrôle a inclus 300 votes, la sécurisation de points, le retour du choix privé après reconnexion et les points hors compétition en archive. Le Tyrolien reste à mesurer.

[Tyrolien](CHARGE-300-TYROLIEN.md) porte la couverture de charge locale à huit jeux sur huit. L’essai couvre sept manches, deux équipes, le passage des six paliers, la chute et l’archive. Un second scénario à trois équipes valide le vote d’attaque, les 100 confirmations, la reconnexion et le déplacement de la cible. Les animations et les essais physiques restent à valider. La matrice conserve ses preuves partielles sans certification intégrale.

## Frise automatique — régie de secours

La recette Chromium de la Frise individuelle joue une première manche en automatique puis reçoit un fichier illisible pour l’extrait suivant. Elle vérifie une seule tentative automatique, l’arrêt en attente, l’affichage du bouton « Réessayer l’extrait », la réponse masquée dans la régie et le redémarrage automatique après « Passer l’extrait », avec les scores et l’historique précédents préservés. Le scénario utilise des extraits de test et complète la preuve partielle du contrôle Auto.

La même recette couvre la seconde commande de secours. Une réponse HTTP 503 est simulée sur le dernier extrait de la Frise automatique. La régie indique l’échec du chargement. Après retour de la source, « Réessayer l’extrait » relance le même titre et la même manche, conserve l’historique et les scores acquis, puis le jeu se termine automatiquement. Une erreur reçue après un changement de manche ou de soirée est ignorée par la régie.

## Nouveau contrôle de charge du Blind test — 10 décembre 2026

Version testée : `66026c883e6378633a1af0af81cb48bda9618f63`. Serveur et clients simulés dans le même processus Node 24.22.3 sous Linux, SQLite temporaire, une régie et une TV par campagne. Cinq manches à 300 joueurs par campagne. La suite Node tournait sur le même environnement durant ces essais. Les écarts de temps entre les campagnes restent des observations ponctuelles.

| Mesure | Rafales de 30 reconnexions | Rafales de 100 reconnexions |
|---|---:|---:|
| Confirmations reçues | 1 500 / 1 500 | 1 500 / 1 500 |
| Confirmation au p95 | 303,2 ms | 228,7 ms |
| Reconnexions récupérées | 60 / 60 | 200 / 200 |
| Reconnexion maximale | 382,7 ms | 1 182,1 ms |
| Dernière réponse visible à la régie / TV, délai maximal | 306,5 / 306,8 ms | 231,4 / 231,8 ms |
| Pic mémoire cumulé du serveur et du simulateur | 439,5 Mio | 559,4 Mio |
| Erreurs / déconnexions imprévues | 0 / 0 | 0 / 0 |

Les assertions vérifient les verdicts, la synchronisation avec la régie et la TV simulées, l'identité des joueurs après reconnexion et la relecture des cinq manches archivées. Les questions sont synthétiques. Le Wi-Fi, l'audio, le rendu graphique et Batocera restent hors périmètre. La matrice conserve 72 preuves partielles et zéro recette intégrale certifiée.

```sh
DECLIC_LOAD_GAME=blind DECLIC_LOAD_ROUNDS=5 DECLIC_LOAD_RECONNECTS=30 node scripts/check-local-load.mjs 300
DECLIC_LOAD_GAME=blind DECLIC_LOAD_ROUNDS=5 DECLIC_LOAD_RECONNECTS=100 node scripts/check-local-load.mjs 300
```

Sur le même code, `npm test` a terminé avec **273 tests réussis**, zéro échec et zéro test ignoré. La suite comprend le cycle automatique des huit jeux sur horloge simulée.

## Campagne Chromium sur les huit jeux — 10 décembre 2026

Version testée : `fac36d72f5729e6af545b2ffa0caeca372941082`. Serveur Node local isolé, Chromium 158, données et extraits synthétiques.

La [planche des huit verdicts TV](captures/tv-huit-verdicts-2026-12-10.jpg) rassemble des captures Chromium recadrées aux limites du plateau. Les vérifications de géométrie ont été effectuées sur les vues complètes : 1280 × 1024, 1920 × 1080, 3840 × 2160 et 768 × 1024. Le test vérifie l'absence de défilement, le centrage, la taille et la position du QR code, ainsi que l'ouverture du formulaire d'inscription par le lien associé.

Les huit plateaux actifs ont passé les contrôles d'entrée, de manche, de révélation et de fin. Le scénario inclut le Bingo ex æquo, le mouvement réduit et la compatibilité des anciens états Ciné Palace. Le test solo a également vérifié les dossiers mémorisés dans Music Studio, les modes solo et répétition et la séparation des données de soirée.

Sur smartphone, les huit jeux ont conservé l'inscription, la confirmation de réponse après rechargement, le verdict et les résultats de soirée au rejeu. Les écrans ont été exercés à 320 × 680 et 390 × 844. La lecture Web Audio a démarré depuis la régie avec des extraits de test. Le scénario du Blind test écrit a également vérifié le blocage du double envoi. Le test de routage a vérifié le transfert régie → TV 1 → TV 2 → régie, la continuité de la position de lecture et les effets du cartoucheur sur la seule sortie active. Ce parcours a dépassé le délai lors du premier passage. Avec les animations réduites et la qualité légère pour les fenêtres de régie et TV, il s'est terminé sans modifier l'application ni les assertions audio.

La première ligne de Bingo, la relance et l'annulation d'une manche au clavier, le bilan du joueur éliminé et le remplacement d'un extrait indisponible au Tyrolien et sur la Frise ont été vérifiés. Les sélecteurs du scénario d'élimination ont été actualisés pour vérifier le choix enregistré et les points hors compétition affichés aujourd'hui.

La suite Node compte 273 réussites, zéro échec et zéro test ignoré. La campagne utilise un seul navigateur de laboratoire pour la diffusion, avec des sources audio synthétiques. Le cast physique, les appareils mobiles réels et une soirée avec une bibliothèque musicale réelle restent à valider. Les 72 contrôles conservent le statut de preuve partielle.

Les captures de la [planche smartphone](captures/smartphone-huit-jeux-2026-12-10.jpg) proviennent des deux tailles testées. La recette roulette a contrôlé la flèche et le secteur doré de la roue impériale, le résultat au centre du jukebox, le choix actif sur téléphone, les reconnexions, un catalogue de 221 playlists et l'archive exportée. La recette de régie a contrôlé la répétition avec 10 figurants et le maintien de la position de Pause/Reprendre à moins d'un pixel CSS près.

Chromium avec SwiftShader a rendu dix compositions distinctes, puis a exercé la perte et la restauration du contexte WebGL en qualité Spectaculaire. Le contenu de manche est resté disponible en secours Canvas 2D. Le scénario de démonstration Tyrolien 3D a conservé le palier pendant la montée et après l'arrivée, avec restauration sans rejouer le déplacement. Cet essai ne mesure pas les performances sur une carte graphique ou une télévision physique.
