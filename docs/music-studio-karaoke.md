# Chantier 15 — Karaoké spontané et participatif
## Karaoké autonome · Grand Soir

Depuis la régie, ouvrir **Choisir un jeu → Karaoké**. Le catalogue affiche uniquement les MP3 locaux disponibles avec synchronisation validée dans Music Studio. Les titres de répétition et ceux de la soirée restent dans leurs bibliothèques respectives.

- **Essai** lance un aperçu privé sur la régie. Il interrompt le morceau en cours et laisse la TV en attente.
- **Chanter** lance le décompte puis le fichier complet avec la voix originale. Le son sort sur l’appareil de la régie. **Écran TV** ouvre la fenêtre dédiée aux paroles. La laisser ouverte et garder la régie active.
- **+** ajoute à la file. **Suivant** démarre la file, puis les titres s’enchaînent automatiquement. Le lecteur permet la pause et le déplacement dans le morceau.
- Appuyer sur **Mode libre** pour passer en participatif. Les invités scannent le QR dédié sur le même Wi-Fi. Accepter ajoute la chanson à la file. Revenir au mode libre ferme les demandes et invalide le QR. Si le QR est inaccessible, ouvrir la régie via l’adresse du PC sur le réseau de la salle.
- **← Jeux** ferme la scène et vide la file temporaire. Une interruption de la régie supérieure à 30 secondes peut imposer une réouverture. Aucun score ni modification de la bibliothèque.

La régie pilote le lecteur. Le serveur local distribue le temps de lecture et les paroles à la fenêtre TV, avec un accès séparé pour les propositions. La précision dépend du réseau et des repères enregistrés. Pour revenir au fonctionnement antérieur, fermer la scène et restaurer la version précédente du logiciel. Aucune migration.

## Chant pendant une manche
Le karaoké est une surcouche de la révélation classique, pas un jeu supplémentaire. Le serveur réutilise la clôture existante de manche, verrouille l'historique et suspend le passage automatique suivant. L'état actif interdit les nouvelles réponses et commandes compétitives. L'arrêt normal ou l'arrêt animateur restaure le verdict et son délai. Aucun micro, aucune captation de voix, aucune notation vocale.

### Préparer une chanson
Music Studio → Paroles & Karaoké. Sélectionner le MP3 indexé, importer un LRC simple/enrichi, SRT, ASS (Dialogue avec Text final, tags k/kf/ko/K), TXT, ou saisir le texte. Les repères sont liés à l'empreinte du MP3, pas à un titre approximatif. Écouter, cliquer sur la forme d'onde du chantier 13 si analysée, saisir le temps de chaque ligne, utiliser « Maintenant », ajuster le décalage, modifier les mots importés et ajouter les repères de fin. Confirmer les droits et la validation. Le remplacement d'une version validée demande une confirmation distincte. Sauvegarde atomique dans music-karaoke.json, jamais dans le MP3. Le JSON exportable contient l'empreinte et les repères ; il est réimportable sur un PC doté du même MP3. Ne pas partager les paroles sans autorisation.
 
### Pendant la soirée
Paramètres dans la régie, entre les manches : activé, manuel/validation/automatique, seuil 60 % par défaut, minimum 3, espacement 3 manches du même jeu. Un joueur actif en compétition ayant définitivement répondu demande une seule fois par chanson de la manche. Les demandes des joueurs déconnectés ne satisfont pas le seuil tant qu'ils sont absents ; une reconnexion retrouve la demande. L'animateur peut déclencher immédiatement lorsque toutes les réponses définitives sont reçues, même après seulement dix secondes. Si des réponses restent possibles, l'acceptation attend la dernière réponse définitive ou le verdict normal ; la fermeture forcée demande confirmation, sans contourner les règles de la frise. Le mode automatique démarre dès que le seuil ET toutes les réponses définitives sont réunis, ou au verdict normal. Par défaut, la chanson continue jusqu'à sa fin naturelle, sans durée maximale de karaoké. L'animateur peut programmer l'arrêt au prochain repère de refrain validé, annuler cet arrêt, ou arrêter immédiatement. Les paroles restent absentes des smartphones et des vues TV avant le verrouillage. Les stats sont indépendantes des scores.

### Source, performance et compatibilité
Source complète uniquement pour MP3 indexé, inchangé, avec paroles validées ; lecture depuis le même repère que l'extrait prévu. Le fichier est servi localement avec ticket opaque temporaire et Range HTTP, plafonné à 24 Mio (limite de chargement mémoire, distincte de toute limite de durée de chant) ; pas de stockage de copie, pas de réencodage. Le navigateur décode le MP3 avant la manche, le même buffer joue sans arrêt ni boucle au passage karaoké. Une échéance de sécurité est programmée sur la source et prolongée sans relance lors du karaoké ; elle évite une lecture indéfinie en cas de perte de connexion. Les autres sources conservent le moteur d'extraits. Deezer : pas de prolongation ni de tentative de récupération de chanson entière. Le moteur ne programme aucune coupure avant la fin naturelle, sauf commande animateur. Les fichiers de durée supérieure à 30 minutes ne sont pas pris en charge par l’éditeur.
 
| Jeu | Compatibilité |
|---|---|
| Blind test | Audio local normal, écoute continue |
| Bingo musical | QCM uniquement |
| Frise | Après fermeture normale ou réponses terminées |
| La bonne pochette | Si question audio locale |
| Reprises | Si question audio locale, sans morceau supplémentaire |
| Dernier survivant | Après fermeture ; éliminés non éligibles |
| Maillon faible | Désactivé (banque et vote) |
| Tyrolien | Désactivé (paliers, vote et attaque) |

Mode téléphone connecté seulement dans cette livraison. Les jeux retirés/archivés ne sont pas réactivés. Les effets audio modifiant la vitesse ou le sens et l'écoute progressive sont incompatibles. Les playlists intelligentes sont calculées à partir des données existantes et des demandes enregistrées (aucune popularité déduite arbitrairement).

### Étude des ressources et droit
- Aegisub : https://aegisub.org/docs/latest/ass_tags/ : spécification des repères syllabiques ASS en centisecondes, import compatible limité aux tags documentés ci-dessus.
- LRCLIB : https://lrclib.net/terms : présence de paroles tierces potentiellement protégées ; l'accès à une API ne confère pas de droit de diffusion. Recherche individuelle explicite, sans clé payante, à partir des métadonnées et de la durée. Correspondance stricte titre/artiste et ±2 s ; toujours vérifier à l’écoute. Le MP3 n’est jamais transmis. Résultats mémorisés une heure en mémoire ; enregistrement local uniquement après autorisation.
- Montreal Forced Aligner : https://montreal-forced-aligner.readthedocs.io/en/v2.2.17/user_guide/index.html ; alignement forcé sur modèles acoustiques, en particulier de parole, dictionnaires et transcriptions. Il convient d'évaluer séparément les résultats sur chant accompagné. Alignement déporté optionnel (voir ci-dessous), puis vérification manuelle. L'éditeur reprend la forme d'onde du chantier 13. Un modèle de chant ou de séparation des voix nécessiterait un test sur PC puissant et un contrôle de licence des poids, pas de calcul lourd pendant les parties.
 
### Tests réalisés
- node --test tests/karaoke.test.mjs tests/game.test.mjs tests/audio.test.mjs : 27 réussites, 0 échec. Tests du moteur dont 300 joueurs simulés (pas 300 WebSockets), seuils, demande unique, modes, droits, empreinte, verrouillage des scores, parseurs et continuité de la même instance audio simulée.
- tests/karaoke-room.mjs : test direct de PartyRoom via le bundle local construit avec la composition réelle du code mais sans embarquer les ressources binaires non accessibles à cet environnement. Trois participants, deux TV simulées, tentative de réponse après clôture, arrêt, suite de manche. Réussi.
- Vérification syntaxique du bundle JS et des modules modifiés. Le build complet avec images, polices et sons n'a pas été exécuté ici, ni les tests réels navigateur/WebSocket/TV et du son sur Batocera. La validation définitive reste à effectuer sur l'installation utilisateur.
- Aucun chantier 14, aucune intervention Cloudflare.

### Limites restant à vérifier ou compléter
La disponibilité est calculée selon l'empreinte et le fichier local ; une panne de décodage déclenche le secours extrait. Le seuil et la durée sont indépendants des points. La synchronisation visuelle utilise l'horloge serveur (pas de mesure de latence physique des TV). L'éditeur prévisualise texte et ligne suivante et dispose d'un aperçu 16:9 plein écran ; déplacer la fenêtre sur la TV pour une vérification physique. Pas de pilotage d'une TV de partie depuis l'éditeur. Mode USB et mécanismes de compétition incompatibles volontairement bloqués. Statistiques persistantes locales par enregistrement, pas de nouvelle page de classement global des chansons. Les statuts de chansons sans MP3 se voient dans la fiche ; le tableau karaoké liste les MP3 indexés. Les fins de chorus issues de l'analyse du chantier 13 sont proposées lorsqu'aucun repère manuel n'est enregistré ; les repères restent vérifiables et modifiables. La qualité effective des modèles vocaux reste à mesurer sur des chansons réelles.

### Préparation sur un PC plus puissant (chantier 13)
Dans Paroles & Karaoké, rechercher et filtrer les chansons puis exporter le lot (jusqu'à 50 titres non validés). Le fichier contient les empreintes exactes, métadonnées, durées et repères, sans MP3 ni paroles. Copier les MP3 autorisés sur le PC de préparation ou utiliser le dossier réseau local. Placer les paroles autorisées au format TXT ou LRC dans un dossier, soit sous le nom exact du MP3, soit sous son empreinte SHA-256. Ne pas mélanger différentes versions. Pour les LRC déjà synchronisés, aucune IA n'est nécessaire.
 
Sur le PC de préparation, installer Python, FFmpeg, Node.js, puis dans un environnement Python dédié :
 
```sh
python -m pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu
python -m pip install demucs
python -m pip install "turbo-lyrics @ git+https://github.com/LoggeL/turbo-lyrics@v0.1.0"
```
 
Depuis le dépôt Déclic Party, commande de préparation :
 
```sh
node scripts/karaoke-prepare.mjs lot.json dossier-mp3 dossier-paroles dossier-resultats --authorized --demucs
```
 
Demucs (https://github.com/facebookresearch/demucs) crée temporairement une piste vocale pour faciliter le repérage. Turbo Lyrics (https://github.com/LoggeL/turbo-lyrics) aligne le texte fourni sur cette piste ; si son contrôle qualité échoue ou si les mots diffèrent, le titre est marqué à traiter. Les MP3 ne sont pas modifiés et le chanteur d'origine reste présent en soirée. L’option --demucs est recommandée pour les MP3 accompagnés. Les poids de modèles ont leurs propres licences à vérifier. ELYSY peut être utilisé séparément pour préparer des fichiers LRC ; pas de dépendance à un service payant.
 
Réimporter les JSON produits (sans report.json) via « Importer les brouillons du PC ». Le serveur retrouve le MP3 par empreinte, refuse les remplacements de synchronisations validées, et conserve chaque import non validé jusqu'à vérification dans l'éditeur. La commande ne s'exécute jamais sur Batocera pendant une partie. Le rapport liste les absences, refus, et propositions ; une comparaison sur un lot réel de 50 titres reste à mener sur le PC de préparation. Le modèle n'a pas été exécuté dans notre environnement de test : seule la validation des résultats simulés a été testée.
 
### Complément de tests (déclenchement immédiat et durée libre)
30 tests unitaires réussis, dont le scénario à dix secondes et les déclenchements simultanés sur dernière réponse ou dernière demande, annulation de la fin de refrain, durée naturelle et conservation exacte de l'historique. Test PartyRoom simulé réussi. Les tests de recherche en ligne et des modèles réels ne sont pas des tests Batocera réalisés.
