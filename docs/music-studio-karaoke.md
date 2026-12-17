# Chantier 15 — Karaoké spontané et participatif
## Conception
Le karaoké est une surcouche de la révélation classique, pas un jeu supplémentaire. Le serveur réutilise la clôture existante de manche, verrouille l'historique et suspend le passage automatique suivant. L'état actif interdit les nouvelles réponses et commandes compétitives. L'arrêt normal ou l'arrêt animateur restaure le verdict et son délai. Aucun micro, aucune captation de voix, aucune notation vocale.

### Préparer une chanson
Music Studio → Paroles & Karaoké. Sélectionner le MP3 indexé, importer un LRC simple/enrichi, SRT, ASS (Dialogue avec Text final, tags k/kf/ko/K), TXT, ou saisir le texte. Les repères sont liés à l'empreinte du MP3, pas à un titre approximatif. Écouter, cliquer sur la forme d'onde du chantier 13 si analysée, saisir le temps de chaque ligne, utiliser « Maintenant », ajuster le décalage, modifier les mots importés et ajouter les repères de fin. Confirmer les droits et la validation. Le remplacement d'une version validée demande une confirmation distincte. Sauvegarde atomique dans music-karaoke.json, jamais dans le MP3. Le JSON exportable contient l'empreinte et les repères ; il est réimportable sur un PC doté du même MP3. Ne pas partager les paroles sans autorisation.
 
### Pendant la soirée
Paramètres dans la régie, entre les manches : activé, manuel/validation/automatique, seuil 60 % par défaut, minimum 3, 45 secondes maximum, espacement 3 manches du même jeu. Un joueur actif en compétition ayant définitivement répondu demande une seule fois par chanson de la manche. Les demandes des joueurs déconnectés ne satisfont pas le seuil tant qu'ils sont absents ; une reconnexion retrouve la demande. L'animateur accepte pour la fin de manche ou confirme une clôture anticipée explicite. La frise attend les réponses conformément à ses règles. Le mode auto attend toujours le verdict normal. La régie permet de prolonger jusqu'au prochain repère ou à la limite du morceau et de la durée maximale configurée. Les paroles restent absentes des smartphones et des vues TV avant le verrouillage. Les stats sont indépendantes des scores.

### Source, performance et compatibilité
Source complète uniquement pour MP3 indexé, inchangé, avec paroles validées ; lecture depuis le même repère que l'extrait prévu. Le fichier est servi localement avec ticket opaque temporaire et Range HTTP, plafonné à 24 Mio et 10 minutes ; pas de stockage de copie, pas de réencodage. Le navigateur décode le MP3 avant la manche, le même buffer joue sans arrêt ni boucle au passage karaoké. Une échéance de sécurité est programmée sur la source et prolongée sans relance lors du karaoké ; elle évite une lecture indéfinie en cas de perte de connexion. Les autres sources conservent le moteur d'extraits. Deezer : pas de prolongation ni de tentative de récupération de chanson entière. La durée maximale ne peut être dépassée, même sur commande de prolongation.
 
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
- LRCLIB : https://lrclib.net/terms : présence de paroles tierces potentiellement protégées ; l'accès à une API ne confère pas de droit de diffusion. Aucun téléchargement automatique, aucune clé payante nécessaire.
- Montreal Forced Aligner : https://montreal-forced-aligner.readthedocs.io/en/v2.2.17/user_guide/index.html ; alignement forcé sur modèles acoustiques, en particulier de parole, dictionnaires et transcriptions. Il convient d'évaluer séparément les résultats sur chant accompagné. Pas d'alignement automatique installé dans cette livraison ; import de repères produits hors serveur puis vérification manuelle. L'éditeur reprend la forme d'onde du chantier 13. Un modèle de chant ou de séparation des voix nécessiterait un test sur PC puissant et un contrôle de licence des poids, pas de calcul lourd pendant les parties.
 
### Tests réalisés
- node --test tests/karaoke.test.mjs tests/game.test.mjs tests/audio.test.mjs : 27 réussites, 0 échec. Tests du moteur dont 300 joueurs simulés (pas 300 WebSockets), seuils, demande unique, modes, droits, empreinte, verrouillage des scores, parseurs et continuité de la même instance audio simulée.
- tests/karaoke-room.mjs : test direct de PartyRoom via le bundle local construit avec la composition réelle du code mais sans embarquer les ressources binaires non accessibles à cet environnement. Trois participants, deux TV simulées, tentative de réponse après clôture, arrêt, suite de manche. Réussi.
- Vérification syntaxique du bundle JS et des modules modifiés. Le build complet avec images, polices et sons n'a pas été exécuté ici, ni les tests réels navigateur/WebSocket/TV et du son sur Batocera. La validation définitive reste à effectuer sur l'installation utilisateur.
- Aucun chantier 14, aucune intervention Cloudflare.

### Limites restant à vérifier ou compléter
La disponibilité est calculée selon l'empreinte et le fichier local ; une panne de décodage déclenche le secours extrait. Le seuil et la durée sont indépendants des points. La synchronisation visuelle utilise l'horloge serveur (pas de mesure de latence physique des TV). L'éditeur prévisualise texte et ligne suivante et dispose d'un aperçu 16:9 plein écran ; déplacer la fenêtre sur la TV pour une vérification physique. Pas de pilotage d'une TV de partie depuis l'éditeur. Mode USB et mécanismes de compétition incompatibles volontairement bloqués. Statistiques persistantes locales par enregistrement, pas de nouvelle page de classement global des chansons. Les statuts de chansons sans MP3 se voient dans la fiche ; le tableau karaoké liste les MP3 indexés. Les fins de chorus issues de l'analyse du chantier 13 sont proposées lorsqu'aucun repère manuel n'est enregistré ; les repères restent vérifiables et modifiables. L'analyse/alignement automatique chant n'est pas implémenté.
