# Déclic Party — Audit et consolidation

## Périmètre et références

Chantier 1 exclusivement. Socle fonctionnel [main à 1d88691](https://github.com/tommcol/declic-party/commit/1d88691edbbc299b883f90b3f7527b5b6dbe80a2). Version jouée à comparer [show-experience à 1bcc1d9](https://github.com/tommcol/declic-party/commit/1bcc1d9513bdbc18289228a9f98a8a902511f516). Au moment de l'audit, show-experience contient main et 38 commits supplémentaires. main cumule les scores bruts et utilise le rang par position dans la liste. show-experience a introduit un barème commun de 100 points par jeu et des rangs ex æquo. Les neuf jeux sélectionnables sur show-experience incluent le Tyrolien. « Une seconde pour trouver » a été retiré du sélecteur par 7aaeb44. L’écoute progressive subsiste dans le moteur.

## Registre du chantier 1

| Priorité | Constat et cause | Solution proposée | Périmètre | Statut |
| --- | --- | --- | --- | --- |
| Haute | Le Tyrolien arrêté sans vainqueur classe les équipes encore en jeu à égalité. Le même barème est donné à chaque membre. La conversion accepte même zéro manche terminée. | Contrôler le statut de la partie et l'éligibilité avant d'attribuer les points. Séparer les résultats de la montagne et la contribution individuelle. | Tyrolien, régie, TV, téléphone, archives | Proposé |
| Haute | Un classement sur le rang seul récompense les scores nuls, y compris à égalité en tête. Le Patron se fonde sur le total maximal positif. | Exiger une contribution positive issue d'une manche validée et des points de soirée acquis selon la règle approuvée. | Tous les jeux et distinctions | Proposé |
| Haute | Un arrêt peut terminer et créditer la manche ouverte dans le moteur commun. Au Tyrolien, l'arrêt écarte le score provisoire. Le statut finished ne différencie pas victoire, arrêt et fin de programme. | Enregistrer le motif de fin et les manches éligibles. Un arrêt prévu par les règles peut valider le jeu. Marquer comme hors classement les arrêts pour incident. | Tous les jeux | Proposé |
| Haute | Le total cumulé et le détail des jeux sont calculés séparément. Un instantané est identifié par l'ID de la première question. Réutiliser cet ID remplace l'instantané antérieur alors que le cumul peut créditer les deux jeux. Au Tyrolien, seules les 20 dernières manches restent détaillées. | Attribuer un identifiant durable à chaque partie et inscrire une seule contribution par partie et par joueur. Conserver les agrégats nécessaires aux distinctions et totaux à travers la compaction. | Régie et archives, téléphone et USB | Proposé |
| Haute | Les seuls réglages de partie peuvent donner des critères différents au podium et au général. La frise affiche score et temps au podium, alors que le général inclut le joker dans le score de comparaison. Le podium Bingo applique l'objectif d'arrêt, alors que la conversion consulte tous les jalons. | Lire les critères officiels via un résultat canonique par jeu. Vérifier les égalités et les arrêts Bingo dans les mêmes scénarios. | Frise, Bingo et interfaces de résultats | Proposé |
| Moyenne | Le groupe d'équipes classique additionne les scores individuels. Une équipe nombreuse peut gagner à moyenne inférieure. Le Tyrolien compare la proportion de bonnes réponses puis le temps moyen des bonnes réponses. | Préserver le résultat de jeu actuel. Soumettre séparément toute normalisation du classement des équipes classiques. | Équipes, régie et TV | Proposé |
| Moyenne | Le classement soirée hérité est renuméroté en USB dans certains écrans. Le téléphone reçoit son propre rang à certaines phases. L'archive sépare téléphone et USB et n'explique pas le détail des attributions. La version show-experience écarte du total les points legacy sans scoringVersion 1 et les conserve en brut. | Réutiliser les mêmes rangs et attributions persistés sur toutes les interfaces. Garder distincts les historiques de barèmes et les deux populations tant que leur rapprochement n'est pas défini. | Régie, TV, téléphone, archive et export | Proposé |
| Moyenne | Sans réponse et déconnexion peuvent finir dans la même catégorie statistique. Le nouveau joueur est admis surtout au salon, mais peut apparaître avec zéro point au général avant sa première partie. | Définir la participation par manche. Garder les acquis en cas de déconnexion et classer à partir de la première contribution éligible. Vérifier la reconnexion par simulation locale dédiée. | Tous les jeux | Proposé |

### Calcul des scores par jeu

| Jeu | Manche et partie | Point à vérifier |
| --- | --- | --- |
| Blind test | Titre et artiste à 50 points chacun par défaut. Réponse générique au barème de la question, généralement 100. Vitesse jusqu'à 50, série jusqu'à 50, chaque bonus au plus une fois par manche. En écoute progressive, base à 100/80/60/40 % et vitesse désactivée. | Réponse partielle avec points, jokers, modes texte, QCM et buzzer. Une erreur rapporte zéro et brise la série si la réponse finale n'est pas complète. |
| Bingo | Identification titre ou artiste et bonus du moteur. Les grilles progressent à la révélation. Le dernier jalon recherché décide des candidats à la victoire, le score départage. | Objectif d'arrêt « première ligne », vainqueurs simultanés, reconnaître une chanson et l'avoir sur sa grille. |
| Frise | Un point par placement correct. Le joker double est enregistré à part. En collectif, la carte est insérée lors de la révélation et les scores de placement restent individuels. | Départage au temps et différence entre score affiché et score de conversion. |
| Reprises | QCM du moteur commun au barème de la question, avec options de bonus et jokers compatibles. | Bonus et aucune bonne réponse. |
| Cinéma musical | Barème commun sur la bonne œuvre, avec options de bonus et jokers compatibles. | Calcul identique côté classement et détail de manche. |
| La bonne pochette | Barème commun sur le bon choix A/B/C/D, avec options de bonus et jokers compatibles. | Réponses nulles et égalités sur le score final. |
| Dernier survivant | Barème commun. Mauvaise réponse ou absence coûte une vie sans protection. En cas d'élimination simultanée de tous les joueurs encore actifs, ils repartent à une vie. Conversion actuelle priorise les joueurs non éliminés. | Vainqueur issu des vies, classement des éliminés, partie sans réponse positive. |
| Maillon faible | Bonne réponse alimente le pot à risque, erreur ou absence vide ce pot. La sécurisation et la fin transfèrent les points acquis. La conversion privilégie les joueurs encore en jeu. | Vainqueur sans performance, vote et égalités, total des transferts, arrêts. |
| Tyrolien | Score individuel du moteur commun dans le parcours actuel, un point par bonne réponse dans l'ancien parcours. Montagne classée par taux de bonnes réponses et vitesse moyenne. Le dernier seul monte. Quatre premières places d'affilée ouvrent une attaque. Le général se fonde uniquement sur le résultat collectif dans show-experience. | Déplacement des Bleus quand les Rouges répondent bien reproduit avec les Bleus seuls derniers. Égalité en dernière position sans montée. Départage aléatoire des cibles à égalité ou sans vote. |

### Reproduction du signalement

Sur show-experience, une simulation Node du moteur Tyrolien avec trois joueurs, deux équipes et une manche révèle des scores individuels exactement égaux à **87, 0, 0**. Les Bleus montent. Lorsque l'animateur arrête avant toute chute, il n'y a aucun vainqueur ni éliminé. La conversion attribue la même valeur interne (-1) aux deux équipes encore en jeu, sans lire leur hauteur. Chacune est classée première et chaque membre reçoit **100 points de soirée**. La distinction Le Patron récompense les trois premiers ex æquo. Arrêter au décompte avec les équipes déjà formées attribue également **100/100/100**, avec zéro manche dans l'historique. Le plafond de 100 par jeu permet un cumul de 1 000 sur dix attributions de ce type. L'origine exacte du total observé dans DXJ7FG4P reste à vérifier sur l'archive locale ou son export. Aucune base locale de cette installation n'a été fournie. Aucun accès aux deux soirées signalées.

### Distinctions

| Distinctions | Critère actuel | Proposition à valider |
| --- | --- | --- |
| Le Patron | Premier total positif, tous les ex æquo | Exiger une contribution éligible et partager la distinction à égalité réelle. |
| L'Éclair et In Extremis | Temps positif ou nul pour une bonne réponse, ex æquo sur la valeur brute | Exiger une mesure cohérente de réponse complète. Le moteur conserve aussi un temps de première partie de réponse. En mode buzzer, contrôler la comparabilité avec le temps téléphone. In Extremis requiert un délai de clôture effectif et une fenêtre proche de la fin. |
| Le Diesel | Progression du taux de réussite entre deux moitiés, deux occasions de chaque côté | Conserver le seuil d'échantillon, comparer les occasions réelles et fixer un écart minimal significatif. |
| En Feu, L'Invincible et Le Roi du Retour | Trois bonnes de suite, cinq manches parfaites sur un jeu terminé, deux bonnes après au moins deux erreurs | Écarter les manches annulées et distinguer les erreurs des incidents techniques. |
| Le Sniper | Au moins cinq occasions et le meilleur taux positif | Conserver le seuil et rendre explicite le nombre d'occasions. |
| L'Encyclopédie et Le Mélomane | Au moins trois titres distincts ou deux genres reconnus | Garder les seuils et n'utiliser que les métadonnées connues. |
| Le Solitaire | Seul à réussir parmi au moins deux lignes de résultat | Exiger des concurrents effectivement en mesure de répondre. |
| La Remontada et Le Chasseur | Gain de places depuis la mi-partie, ou gains cumulés de manche en manche | Exiger une progression liée à une performance, au-delà d'un mouvement dû aux absences ou éliminations. |
| Les Inséparables | Groupe avec au moins deux membres et cinq manches à au moins 50 % | Rattacher l'éligibilité au groupe et couvrir le Tyrolien, dont les affectations ne passent pas par le champ utilisé par cette distinction. |

### Barèmes soumis à validation

Tous plafonnent un jeu à 100 points. Un joueur sans contribution positive et vérifiable reçoit 0. Une réponse partielle reconnue par les règles peut rendre éligible. Ex æquo au rang officiel, mêmes points et rangs de compétition (1, 1, 3). Les simulations ci-dessous sont en individuel sur des parties classables.

| Barème | Scores bruts 87/0/0 | Scores bruts 180/160/120 | Scores bruts 180/180/120 | Avantage et limite |
| --- | --- | --- | --- | --- |
| A. Places fixes, 100/70/50/30 à partir de la 4e | 100/0/0 | 100/70/50 | 100/100/50 | Lisible au micro. Les écarts de performance et les écarts au-delà de la troisième place sont peu visibles. |
| B. Pourcentage du meilleur score brut | 100/0/0 | 100/89/67 | 100/100/67 | Reflète l'écart et neutralise l'échelle brute entre jeux, mais un bonus élevé peut beaucoup peser. Le score brut ne désigne pas toujours le vainqueur du Bingo ou du Survivant. |
| C. 70 % de A et 30 % du taux d'occasions réussies, arrondi au point | 100/0/0 si l'unique joueur éligible réussit son unique occasion | 94/67/47 à 80/60/40 % | 94/94/47 à 80/80/40 % | Valorise la régularité. Nécessite de définir une occasion par jeu et de partager le résultat du rang en cas d'égalité officielle, par exemple via le taux moyen du groupe ex æquo. |

Recommandation proposée **A** avec le classement officiel de chaque jeu. En équipe, la place de l'équipe détermine le barème, puis seuls les joueurs ayant apporté une contribution positive vérifiée reçoivent la valeur. Par exemple, si deux joueurs sur trois de l'équipe gagnante ont contribué, ils reçoivent 100 chacun et le troisième reçoit 0. Le podium de la montagne reste collectif. Une partie interrompue par incident reste visible avec ses scores bruts des manches validées et rapporte 0 au général. Une fin autorisée par les règles, comme un Bingo arrêté sur une première ligne validée, peut compter. Les joueurs arrivés plus tard gardent leurs points à partir des jeux qu'ils disputent. Le cumul récompense aussi l'assiduité.

### Aperçu du détail en régie et en historique

Exemple avec le barème A. Le résultat est identique dans l'archive, l'export, la TV et le smartphone, où on peut afficher seulement les colonnes utiles.

| Joueur | Score brut | Rang officiel | Bonus | Points soirée | Motif | Cumul |
| --- | ---: | ---: | --- | ---: | --- | ---: |
| Camille | 87 | 1 | Rapidité +37 comprise dans les 87 | 100 | Première place, contribution vérifiée | 170 |
| Morgan | 0 | — | — | 0 | Aucune contribution positive sur une manche validée | 70 |

### Tests et limites

- Node.js v24.22.3, suites existantes exécutées localement dans deux copies indépendantes. main 95/95, show-experience 112/112. Les suites ne couvrent pas tous les parcours complets ni les appareils réels.
- Reproduction isolée avec `createGame`, `startMountain`, `applyMountain`, `eveningGamePoints` et `eveningDistinctions`. Résultats indiqués ci-dessus. Aucun test sur Batocera.
- Le contrôle d'un arrêt répété et de l'absence de score brut pendant le décompte est couvert par la suite. Il faut ajouter après validation des scénarios de crédit unique de bout en bout, de reconnexion, d'égalité, de retour au salon et d'archive à la suite d'un arrêt. Un test isolé montre qu'enregistrer deux fois le même instantané n'augmente pas le nombre d'instantanés.
- Modification réalisée à cette étape, ce document de suivi uniquement. Aucun barème ou code applicatif modifié. Aucune installation Batocera à lancer pour cette étape. Pour le prochain lot, prévoir un commit séparé avec version de barème persistée et lecture compatible des anciennes archives, afin qu'un retour au code précédent ne demande aucune réécriture de l'historique.
- Statuts de suivi disponibles : à analyser, proposé, validé, développé, testé et définitivement validé. Les corrections du chantier 1 attendent la validation des règles. Chantiers 2 à 6 et les cinq fonctionnalités supplémentaires : à analyser lors de leurs chantiers respectifs.

## Option A validée et mise en œuvre

Le barème commun attribue 100, 70, 50 puis 30 points à partir du quatrième rang.
Les ex æquo partagent le rang. Les points exigent une bonne réponse ou une réponse partielle reconnue sur une manche validée. En équipe, le rang est celui de l’équipe et l’éligibilité est individuelle. Les parties interrompues rapportent zéro. Le Bingo peut se terminer sur une première ligne validée. Le Patron exige un total en tête et une attribution vérifiée.

Le moteur partage le calcul entre les parcours téléphone et USB. Chaque nouvelle partie reçoit un identifiant durable. Le détail en régie et dans l’archive expose score de jeu, place, bonus enregistrés, points, motif et cumul. Les anciennes archives conservent leurs résultats. Les anciens totaux actifs possédant une version de barème sont repris tels qu'ils ont été crédités, et le nouveau détail apparaît pour les nouvelles attributions. Le détail des bonus anciens déjà compactés peut être indisponible.

Tests ajoutés pour le Tyrolien interrompu avec 87/0/0, l'hypothèse d'une équipe gagnante avec un coéquipier sans contribution, les ex æquo, les identifiants de partie et le Bingo arrêté sur une ligne validée. Le test de serveur local vérifie le résultat transmis à la régie, à la TV et au téléphone ainsi que l'archive après redémarrage. Le test sur l’installation Batocera et la validation définitive restent ouverts.

Ce lot est intégré sur show-experience, où résident le classement normalisé et les archives de soirée. Les autres propositions de distinction restent à valider. Le retour à la version précédente peut être effectué en annulant le commit applicatif ou en redémarrant depuis sa révision parente, avec le même dossier de données.

## Chantier 2 — Synchronisation et fiabilité

Audit de show-experience à aac6193 et comparaison avec main à 1d88691. Développement en attente de validation.

| Priorité | Constat et cause | Solution proposée | Périmètre | Statut |
| --- | --- | --- | --- | --- |
| Haute | Le moteur fixe startAt et endAt sur le serveur, mais chaque écran les compare à sa propre horloge. Avec trois secondes de retard du téléphone, une simulation de ces conditions reproduit le décalage et les trois secondes restantes d'une fenêtre de cinq secondes. | Caler les écrans sur l'heure du serveur avec mesure de l'aller-retour, actualisation au retour à l'écran et référence monotone côté navigateur. Le serveur garde la décision finale sur l'acceptation des réponses. | Régie, TV, téléphone. Horloge locale conservée en USB. | Proposé |
| Haute | À la réception d'un état, le compteur de rendu est remis à null. Si le prochain rafraîchissement intervient après l'ouverture, la transition null vers zéro peut laisser le téléphone sur l'écran de décompte. Simulé en appliquant la condition actuelle. | Comparer la phase effectivement affichée avec la phase courante et rafraîchir sur franchissement de l'ouverture ou de la fermeture, même après une suspension. | Tous les écrans connectés | Proposé |
| Haute | La régie connaît les connexions et certaines réponses, mais ne sait pas si un appareil a affiché la question. Après reconnexion, elle ne distingue pas un écran encore en attente d'un joueur prêt. | Accusé d'affichage par appareil et par tentative, état de présence indépendant et fenêtre serveur visible. Déclencher une alerte discrète si l'affichage n'est pas confirmé alors que le délai court. | Régie et téléphone | Proposé |
| Haute | Pause/reprise et fin existent, mais passer un extrait n'est pas mutualisé. Une relance devrait invalider les soumissions de la tentative précédente. | Pause/reprise avec délai conservé. Relance et remplacement avant révélation avec une nouvelle tentative, effacement des réponses provisoires et aucun crédit. Annulation avant révélation explicitement tracée. Après révélation, conserver la manche et proposer la suivante. | Moteur commun, régie et Tyrolien | Proposé |
| Haute | Le moteur ignore certaines répétitions et accepte les tentatives autorisées en texte, joker et progressif. L'accusé received peut annoncer accepted si une ancienne réponse du joueur existe. Certaines commandes d'animateur sont liées à la phase sans identité de tentative obligatoire. | Réponse serveur explicite avec le motif et identifiant de tentative pour les commandes sensibles, en gardant les nouveaux essais autorisés. | Régie et téléphone | Proposé |
| Moyenne | La reprise restaure l'identité à partir du jeton et le dernier état serveur. La fermeture réseau déclenche une reconnexion différée. Le retour de veille ou la reprise d'un onglet avec connexion silencieusement interrompue restent à vérifier. | Redemander le dernier état après reprise de visibilité ou retour du réseau et calibrer à nouveau le temps. Respecter l'échéance réelle, restaurer la réponse déjà validée et conserver identité, avatar, équipe et score. | Téléphones et écran TV | Proposé |

### Maquette de la console

Pendant les réponses, distinguer deux colonnes dans la console existante.

| Joueur | Connexion | État de la manche |
| --- | --- | --- |
| Camille | Connectée | Question affichée · réponses ouvertes |
| Morgan | Connecté | Affichage en attente |
| Alex | Déconnecté | A répondu avant la coupure |
| Lou | Connectée | Éliminée · spectatrice |

Préparation et question affichée sont distinctes. « Sans réponse » s'affiche après la clôture, et la connexion reste visible séparément. L'élimination est conservée comme statut de jeu, le rôle spectateur comme état d'affichage.

### Vérifications et limites

- Le test d'intégration Node du serveur local passe sur aac6193. Il couvre une manche partagée, le retour d'un écran TV, la reprise du joueur par jeton et les scores, équipes et archives après redémarrage.
- Les deux scénarios d'horloge et de décompte ont été simulés à partir des conditions actuelles. Les causes précises du cas observé sur le téléphone physique restent à confirmer.
- Rechargement en question et révélation, fermeture du navigateur, Wi-Fi perdu, veille, rotation et reconnexion entre jeux restent à tester sur les navigateurs et appareils. Tests à faire avec des données isolées de NYE7FZWP.
- Aucun changement applicatif ni mise à jour Batocera pour cette étape d'audit.

### Mise en œuvre — horloge et affichage de la manche

Les trois corrections ont été validées. Ce premier lot cale les écrans connectés sur un échantillon horodaté du serveur, corrige le passage du décompte aux réponses et redemande l'état à la reprise de visibilité ou du réseau. L'absence de réponse à une demande d'état déclenche une reconnexion. La régie différencie l'attente d'affichage des réponses reçues et le serveur n'accuse réception que pour une réponse effectivement enregistrée. Un test d'intégration vérifie l'horodatage, l'identité de la manche, son échéance et la confirmation d'affichage envoyée à la régie.

Les commandes de relance, remplacement et annulation avant révélation restent à développer. Les essais navigateur et Batocera restent à faire.

## Chantier 3 — Cycle de soirée

Audit de main à 1d88691 et de show-experience à 22b9e35. Les commandes Relancer, Remplacer l’extrait et Annuler du chantier 2 sont reportées à la demande de l’animateur.

| Priorité | Constat | Proposition | Statut |
| --- | --- | --- | --- |
| Haute | La création ouvre un salon vide côté serveur, mais conserve l’étape de préparation, le jeu et les playlists du navigateur. | Créer une nouvelle soirée démarre au choix du jeu sans présélection. Réutiliser les réglages démarre à la même étape avec les paramètres et playlists précédents. Reprendre restaure la soirée active. | Proposé |
| Haute | Le décor TV est annoncé après les règles. Une roulette de playlists a une étape catégorie, puis une étape playlist. | Afficher le décor TV dès le choix du jeu. Passer aux règles, playlists, participants puis lancement. Afficher la catégorie retenue comme étape intermédiaire et vérifier l’utilisation de la playlist finale. | Proposé |
| Moyenne | Les commandes de fin sont réparties. Le bouton Classement général lance la cérémonie. | Regrouper Revenir au salon, Choisir le jeu suivant, Podium du jeu, Classement général TV, Podium général et Clôturer. Garder roulette, vote, surprise et autre playlist. | Proposé |
| Haute | Une manche révélée est historisée, mais un lancement suivi d’un abandon peut manquer d’un état distinct. | Distinguer manches lancées, validées, interrompues et annulées lorsqu’elles existent, puis fin normale et interruption. Appliquer le barème du chantier 1 aux résultats validés. | Proposé |
| Haute | Le dialogue annonce la suppression définitive, alors que le serveur écrit une archive avant de fermer le salon. | Nommer l’action Clôturer et archiver. Donner une confirmation dédiée à la suppression définitive d’une archive. | Proposé |
| Moyenne | L’archive contient des résultats, jeux, distinctions et statistiques. Elle ne dispose pas systématiquement de la durée ni de tous les inscrits, notamment sans partie. | Enregistrer création et clôture, présenter les inscrits et les résultats d’équipes, conserver les anciens résultats et vérifier le téléchargement JSON. | Proposé |

Aperçu accueil : **Créer une nouvelle soirée** · **Réutiliser les réglages** · **Reprendre la soirée active**. Une confirmation annonce l’archivage de la soirée précédente lorsqu’elle est remplacée.

Onze tests ciblés sur le cycle serveur et les roulettes passent, dont le remplacement après incident et la sélection catégorie puis playlist. Les essais du téléchargement réel et sur Batocera restent à faire. Aucun changement applicatif à cette étape.

### Mise en œuvre — accueil et clôture

Les trois actions d’accueil ont été validées et intégrées. Les deux chemins de création ouvrent le choix du jeu, avec une sélection vierge ou avec les derniers réglages et playlists mémorisés sur le navigateur de régie. La reprise rouvre la session active, y compris les résultats si la partie est terminée. La confirmation de clôture indique l’archivage et le retour à l’accueil.

La suite locale et une simulation ciblée du parcours de création/réutilisation/clôture ont été exécutées. Le test dans un navigateur réel et le téléchargement de l’archive restent à vérifier. Les autres propositions du chantier 3 restent ouvertes.

### Mise en œuvre — préparation du jeu

Le parcours validé affiche le décor TV dès que le choix du jeu est connu. En reprenant une soirée, la régie retrouve exactement l’étape règles, playlist ou participants annoncée à la TV. Les votes et roulettes distinguent catégorie, jeu et playlist retenus. Une catégorie intermédiaire ne remplace jamais les playlists sélectionnées. La régie applique le résultat final lors de sa révélation ou à la réception de l’état de la soirée après reconnexion. Au Tyrolien, une playlist sélectionnée prime sur les extraits de démonstration.

Le test d’intégration vérifie le décor TV pendant les réglages, la roulette en deux étapes, la playlist enregistrée dans la partie préparée et la conservation des identifiants joueurs. Une simulation ciblée vérifie l’application du résultat final côté régie. L’essai complet en navigateur, avec extraits réels, et l’installation Batocera restent à vérifier. La fin de jeu, le suivi des manches et les évolutions de l’historique restent ouverts avant le chantier 4.

### Mise en œuvre — fin de jeu et archives

La fin d’un jeu regroupe les commandes de suite, de retour au salon, de diffusion du podium du jeu, du classement général, du podium général et de clôture. Le journal distingue les manches terminées des manches interrompues, y compris lorsqu’un extrait du Tyrolien est passé. Une interruption ne crée pas de manche validée ni de points de soirée. Les commandes de relance, remplacement et annulation restent reportées.

Les nouvelles archives affichent les inscrits, les manches terminées et interrompues, les résultats d’équipe disponibles et la durée si la soirée a une heure de création enregistrée. Les archives antérieures conservent leurs données. La suppression d’une archive est une commande distincte avec confirmation et contrôle de la session animateur.

Le test d’intégration redémarre le serveur et compare l’archive complète, puis la supprime dans le stockage de test en vérifiant que la soirée active reste accessible. L’export JSON a été vérifié en simulant le clic et en contrôlant le contenu du fichier généré. Le téléchargement dans un navigateur réel et l’essai Batocera restent à vérifier.

## Chantier 4 — Régie professionnelle

Audit du code publié sur show-experience à 6845b9d, avec main à 1d88691 comme référence. La régie dispose déjà d’un aperçu TV, de commandes de spectacle et de mixage, d’onglets Participants / Statistiques / Assistant, d’un état de manche et de suggestions locales. Cet audit porte sur le code. La lecture en situation réelle reste à valider.

| Priorité | Constat et cause | Proposition | Statut |
| --- | --- | --- | --- |
| Haute | La manche, son chronomètre et les commandes sont au centre. La colonne de droite change entièrement selon l’onglet. | Entête fixe dans la colonne de droite avec phase, manche, chronomètre et réponses. Action principale dans la zone de commandes centrale. | Proposé |
| Haute | La liste de droite connaît les connexions et la confirmation d’affichage. Une attente d’affichage et une absence de réponse sont facilement confondues pendant le direct. | Résumer inscrits, connectés, en lice et répondu. Montrer séparément connexion, état de manche et équipe. Accès rapide aux joueurs en attente ou déconnectés. Signaler un affichage non confirmé sans diagnostiquer un appareil à tort. | Proposé |
| Haute | Les suggestions micro sont entre le bloc de révélation et l’onglet Assistant. Les cartes publiques et notes privées suivent des parcours différents. | Une ou deux phrases au même endroit, adaptées à la phase et au jeu. Écarter les données insuffisantes, les secrets et les répétitions. Conserver un aperçu avant diffusion. | Proposé |
| Moyenne | Les statistiques et commandes TV existent, avec notamment moyenne et médiane des bonnes réponses, progression et résultats musicaux. | Distinguer données de pilotage et résultats diffusables. Vérifier les échantillons, les ex æquo et la signification des temps. Conserver l’aperçu et les modes automatique et manuel. | Proposé |

### Maquette de travail

| Aperçu et commandes | Console fixe à droite |
| --- | --- |
| Aperçu TV et ouverture de l’écran public | Manche 4 / 10 · Réponses ouvertes · 12 s |
| Commande principale « Révéler » lorsque disponible | 8 inscrits · 7 connectés · 8 en lice · 6 réponses |
| Pause et commandes secondaires | Morgan · Affichage non confirmé ; Lou · Déconnectée |
| Spectacle et mixage | Après révélation, « Alex et Sam sont à égalité en tête. » Puis accès au suivi détaillé des joueurs, aux statistiques et à l’aperçu de diffusion. |

Les valeurs sont fictives. Premier lot proposé : bandeau de manche, états des joueurs et action principale. Deuxième lot : suggestions micro locales et contexte propre à chaque jeu. Troisième lot : statistiques et commandes de diffusion. Les commandes d’incident reportées au chantier 2 restent reportées. Aucun changement applicatif ni test d’interface pour cet audit. Organisation en attente de validation.

### Mise en œuvre — bandeau de direct

Le premier lot validé place la phase, le numéro de manche, le chronomètre, les inscrits, les connexions et le nombre de réponses au-dessus des onglets de la console. Les commandes restent au centre. Le signal « Affichage non confirmé » concerne les joueurs connectés et en attente pendant l’ouverture des réponses. Le bandeau reste présent sur les onglets Participants, Statistiques et Assistant.

La suite locale a réussi et une simulation ciblée sur le rendu de la console vérifie le changement d’onglet, le comptage et la fermeture des réponses. L’essai visuel sur Batocera et les lots Assistant, statistiques et diffusion restent à faire.

### Mise en œuvre — À dire au micro

La console de droite affiche jusqu’à deux phrases issues de la manche révélée. L’assistant donne la priorité à un événement propre au jeu : palier ou attaque du Tyrolien, palier du Bingo, vies ou repêchage du Survivant, vote ou élimination du Maillon faible. Les informations générales déjà calculées complètent les suggestions lorsqu’elles sont pertinentes. Une réponse unique n’est signalée que sur un échantillon d’au moins quatre joueurs. La régie peut prévisualiser une suggestion de jeu avant de la diffuser sur la TV.

Une simulation ciblée a vérifié les cas Bingo, Tyrolien, Survivant et Maillon faible, ainsi que l’absence de suggestion avant révélation. La suite locale et les tests de syntaxe ont été exécutés. Les essais en direct sur Batocera et le lot statistiques et diffusion restent ouverts.

### Mise en œuvre — statistiques et diffusion

La régie affiche le taux de réussite d’une manche sur le nombre de joueurs en lice, les temps moyen et médian des bonnes réponses, et les dernières réponses chronométrées côté régie. Les écarts de score sont indiqués lorsque le classement repose sur ces scores. Les détails par artiste, genre, décennie et titre restent accessibles.

Le graphique de manche sépare les réponses bonnes, partielles, incorrectes et absentes. Il est disponible après révélation. Les cartes statistiques passent par une prévisualisation avant diffusion manuelle. Le serveur valide les catégories et bornes du graphique et empêche sa diffusion pendant les réponses. La diffusion automatique et les commandes de spectacle restent disponibles.

La suite locale couvre les ex æquo, les temps et les valeurs acceptées par le graphique. L’essai visuel TV et Batocera reste à faire. Les développements du chantier suivant commenceront par un audit jeu par jeu.

## Chantier 5 — Audit des jeux

La sélection de show-experience à dfb87fe propose le Blind test, le Bingo, la Frise, les Reprises, Cinéma musical, la Bonne pochette, le Dernier survivant, le Maillon faible et le Tyrolien. L’écoute progressive est une option du Blind test. Les jeux sont examinés et traités un par un.

### Jeu 1 — Blind test du Grand Studio

| Priorité | Constat et cause | Proposition | Statut |
| --- | --- | --- | --- |
| Haute | Pour Titre + Artiste en écrit, le moteur mémorise le premier élément reconnu et l’instant de la réponse complète. Les statistiques utilisent le premier. Simulation : Camille trouve le titre en 1 s et termine en 5 s. Morgan trouve les deux en 3 s. La TV, la régie et les statistiques désignent actuellement Camille comme la plus rapide. Les scores bruts sont égaux. | Calculer la rapidité d’une réponse complète avec son temps de complétion, sans modifier le bonus déjà calculé ni les scores. Utiliser le même temps pour le récapitulatif, les suggestions, les statistiques et les distinctions. En oral, mesurer la prise de main qui complète la réponse d’un même joueur. Préserver les archives existantes. | Proposé |
| Moyenne | La TV montre le compteur de réponses et le temps dans deux éléments distincts. Le récapitulatif automatique affiche correctes, partielles, incorrectes et absences. Il est masqué en mode buzzer, où l’absence de buzz adverse n’est pas une absence de réponse écrite. | Regrouper chrono et progression visuellement. En QCM, afficher la répartition par choix après révélation ; en écrit, afficher les résultats par catégorie ; en oral, distinguer prises de main, réponses validées et joueurs sans prise de main. | Proposé |
| Moyenne | La révélation montre titre et artiste et peut indiquer les joueurs qui les ont reconnus. Une question peut demander un élément unique. | Mettre en avant l’élément demandé, conserver les deux métadonnées à la révélation et accorder les suggestions micro aux bonnes réponses complètes ou partielles. | Proposé |

Vérifications réalisées : 39 tests existants ciblés. Simulation indépendante jusqu’aux résultats pour QCM, écrit, buzzer téléphone et buzzer USB. Le passage de Titre + Artiste vers Titre en QCM est prévu par le parcours actuel. Une série avec égalités de temps, variantes de texte et comportement après synchronisation reste à rejouer après validation. Essais des extraits réels, des téléphones et de la TV sur Batocera à faire. Aucun code applicatif modifié pour cette étape.

### Mise en œuvre — Blind test

La rapidité affichée et la distinction L’Éclair utilisent l’instant où la réponse est complète lorsque le moteur l’a enregistré. Les scores et les bonus de rapidité gardent leur calcul actuel. Le Grand Studio regroupe le chronomètre et le nombre de réponses, met en évidence les éléments attendus de la révélation, puis montre la répartition par choix en QCM et un bilan des prises de main en buzzer. La synthèse écrit conserve la distinction entre réponses complètes, partielles, incorrectes et absentes.

Le test de régression vérifie qu’un titre trouvé plus tôt ne devance pas une réponse complète donnée plus vite et que deux réponses complètes au même instant restent ex æquo. L’essai audiovisuel sur Batocera reste à effectuer.

### Jeu 2 — Bingo musical

L’audit confirme que les trois paliers, le journal des tirages, la révélation TV et l’arrêt sur le premier palier existent déjà. La version publiée compte les lignes et les colonnes. Cela diffère de la description initiale limitée aux lignes horizontales. Cette mécanique a été conservée.

Le parcours explique les objectifs avant le lancement. En régie, les joueurs à une case sont regroupés par Bingo, Double Bingo et Triple Bingo, et la grille complète est affichée séparément. Le téléphone distingue les cases cochées, lignes et colonnes. Le classement de rapidité de la manche affiche les ex æquo.

Le nouveau test joue les 16 tirages, contrôle les deux grilles complètes et les co-vainqueurs, et vérifie en parallèle l’arrêt au premier palier avec les mêmes points pour les deux joueurs à égalité. L’essai visuel sur les appareils de la soirée reste à faire.

### Jeu 3 — Frise musicale

Le Chronoscope affichait déjà la carte insérée avec animation et comptait les propositions par emplacement en régie. La TV présentait la frise chronologique mais n’exposait pas la répartition collective des emplacements. Elle indique maintenant les positions proposées, le choix arrivé en tête ou les ex æquo, et la position correcte selon les années voisines. En cas d’absence de vote, elle indique qu’aucun placement n’a été proposé. La frise continue d’insérer chaque chanson à sa place chronologique selon les règles existantes.

Les tests parcourent les deux modes jusqu’au résultat final, dont des années égales, des absences de réponse et des placements simultanés. Ils vérifient que le détail des votes reste caché avant révélation et est partagé à la révélation en collectif. Le rendu en salle reste à vérifier.

### Jeu 4 — Les Reprises

Battle Stage disposait déjà du choix de sens, de la vérification de l’extrait effectivement joué, du compteur de questions, du raccourci avec le stock vérifié et de la présentation côte à côte. La consolidation exige un interprète correspondant exactement à la référence normalisée, écarte les doublons et exclut des réponses l’interprète de la version que les joueurs viennent d’entendre. L’année de l’enregistrement diffusé est visible à la révélation lorsqu’elle est renseignée. L’autre année apparaît seulement si des données dédiées sont ajoutées à une future version du catalogue.

Les tests ciblés couvrent les deux sens, une fausse correspondance d’interprète, les doublons, les quatre choix et la confidentialité de l’année avant révélation. L’audio des fournisseurs en soirée et les années manquantes du catalogue restent à vérifier sur de vrais extraits.

### Jeu 5 — Cinéma musical

Les suffixes techniques de type BO, OST et bande originale sont retirés avec la même règle pour l’œuvre attendue et les choix. Les variantes identiques après normalisation ne font plus de doublons et une question conserve le nombre de choix configuré. Ciné Palace montre l’œuvre, le morceau, l’interprète et l’année de l’enregistrement si elle est connue. En conduite automatique, la révélation du Ciné Palace dure au moins six secondes. Les choix de l’animateur en conduite manuelle restent disponibles.

Le scénario de test couvre cinq propositions, deux variantes de la même œuvre, le masquage de l’année avant le verdict et le délai minimal. La cohérence de toutes les fausses pistes et des métadonnées d’œuvre, ainsi que l’essai avec de vrais extraits et une TV, restent à vérifier en situation.

### Jeu 6 — La bonne pochette

La sélection vérifie déjà l’audio et les pochettes avant le lancement. Les options A–D restent anonymes avant la révélation et les tests existants couvrent les jokers. La révélation TV agrandit maintenant la pochette gagnante et affiche le nombre de derniers choix par lettre. Les absents restent distincts. Une même image Deezer en deux tailles ne constitue plus deux propositions. La grille mobile conserve deux colonnes.

Les tests ciblés couvrent les images absentes, deux tailles d’une même pochette et le comptage d’un seul vote par joueur. Les cas de visuels distincts mais similaires et la lisibilité réelle sur smartphone et TV Batocera restent à vérifier.

### Jeu 7 — Dernier survivant

Les vies, les pertes, le bouclier et le mode spectateur sont déjà gérés. La régie et les écrans distinguent désormais une absence de réponse lorsqu’elle explique le résultat de la manche, signalent la dernière vie et rendent explicite le statut spectateur. Le titre de Dernier survivant est réservé au vainqueur désigné par le moteur. Si la partie s’achève avec plusieurs joueurs en lice, l’affichage le précise.

Le test de bout en bout couvre un joueur absent qui sort, deux derniers joueurs sans réponse qui repartent avec une vie, le blocage d’un spectateur et l’attribution du résultat au vainqueur de la manche suivante. Les règles existantes de repêchage sont conservées. Pour l’audit : proposer de garder le repêchage à une vie et, si le stock est épuisé, d’afficher les joueurs encore en lice sans déclarer de vainqueur unique. L’essai à distance sur TV reste à faire.

### Jeu 8 — Maillon faible

Les règles existantes sont conservées. Sur téléphone, les points acquis et à risque sont visibles au-dessus des réponses. Lorsque le joueur peut sécuriser, le bouton est explicite et le transfert donne un retour chiffré. Le résultat d’un vote indique si l’absence d’élimination vient d’une égalité qui subsiste après départage ou d’un vote sans voix. L’identité des votants reste privée.

Le test couvre sécurisation, mauvaise réponse, égalité, absence de vote, vote privé, joueur éliminé, transfert final et vainqueur. La relance de manche et les autres commandes d’incident reportées au chantier 2 restent hors de ce lot. L’essai visuel sur téléphone reste à faire.

### Jeu 9 — Le Tyrolien

La régie explique la montée lorsqu’une équipe termine seule dernière, l’absence de montée en cas d’égalité à la dernière place, et le déclenchement d’une attaque après quatre premières places consécutives. Lors d’une attaque, elle identifie l’équipe à l’origine du mouvement et sa cible. La chute au-delà du dernier palier est explicitée. « À dire au micro » réutilise la même explication. Le jeu collectif reste déterminé par le taux de bonnes réponses puis la vitesse moyenne à taux égal, tandis que les scores individuels suivent le moteur commun.

Une bonne réponse des Rouges peut faire monter les Bleus si les Bleus terminent seuls derniers. Cela correspond aux règles en vigueur. L’explication et le décor alpin ont été vérifiés côté code. Les tests couvrent des équipes de tailles différentes, l’égalité, les séries, l’attaque automatique, le vote, la chute et la victoire finale. L’essai sur la TV de Batocera reste à faire.

Les neuf lots de correction du chantier 5 sont publiables séparément. Le chantier 6 commence par le mode répétition et la préparation audio, puis les essais des parcours, de charge et de compatibilité.

## Chantier 6 — Répétition et qualité

Référence auditée : show-experience à f6ba14c, main à 1d88691. Le dépôt contient déjà un serveur Node paramétrable par port et répertoire de données, un test navigateur et un script de charge qui démarrent des serveurs isolés. Le script de charge couvre actuellement 4, 10, 30, 50, 100, 200 et 300 joueurs sur une question. Ces paliers et cette durée ne constituent pas la validation d’une soirée prolongée sur Batocera. Le prototype Grand Soir — Le Plateau Vivant sert de référence à la mise en scène.

### Mode répétition proposé

| À l’écran | Comportement |
| --- | --- |
| **Mode répétition** depuis l’accueil | Ouvre une session dédiée avec bandeau visible sur la régie et la TV, et une invitation de test distincte. |
| **Choisir un jeu** | Réutilise la partie réelle, sa régie et son décor. Jeu par jeu, fournir un scénario adapté, particulièrement Bingo, Frise, éliminations, votes et Tyrolien. |
| **Simuler la manche** | Proposer des joueurs fictifs et des situations choisies : juste, faux, sans réponse, égalité et podium. La route ordinaire de validation du moteur calcule les résultats. |
| **Rejouer le scénario** | Repartir du début du scénario, à l’abri des écritures de la vraie soirée. La relance d’une manche réelle reste le sujet reporté du chantier 2. |
| **Quitter la répétition** | Revenir à la soirée active. Les scores et archives de répétition restent hors des résultats réels. |

Découpage proposé : valider d’abord l’isolation et un scénario complet de Blind test avec mini-podium. Étendre ensuite aux huit autres jeux, aux votes et roulettes, puis à l’audio réel et aux vérifications de charge. Prévoir un environnement de test avec un stockage et une origine navigateur distincts. Le port dédié constitue une option d’installation compatible avec le serveur Node existant.

Vérification réalisée : deux serveurs Node temporaires avec le même identifiant d’animateur et des répertoires distincts ont produit des codes différents. Clôturer la répétition a laissé la soirée de référence intacte. Les soirées réelles et leurs archives n’ont pas servi au test. Organisation proposée en attente de validation. Aucun code applicatif modifié.

### Mise en œuvre — première répétition

Le serveur Node accepte `--rehearsal-port 3102`. Lorsqu’il est configuré, l’accueil de la vraie soirée propose **Mode répétition**. Ce lien ouvre le port de répétition avec stockage temporaire et origine distincts. La régie, la TV et le téléphone y affichent le bandeau RÉPÉTITION.

**Répéter le Blind test** prépare une question sur une mélodie de démonstration et inscrit trois joueurs fictifs. Après le décompte, l’animateur peut simuler une bonne réponse, une erreur et une absence, ou une égalité avec un absent. Il déclenche ensuite la révélation et le podium depuis la régie habituelle. Depuis l’accueil du port de répétition, on peut recommencer le scénario ou revenir à la vraie soirée. Pour retrouver les joueurs fictifs après un rechargement de la régie, recommencer le scénario.

La suite locale compte 123 tests. Un essai indépendant sur les deux ports a piloté la manche sur WebSocket jusqu’au podium ex æquo, puis clôturé la répétition et contrôlé que la vraie soirée et son historique étaient intacts. Le contrôle visuel et audio dans le navigateur et sur Batocera reste à faire. Les huit autres jeux, roulettes et votes du mode répétition restent à intégrer.

### 6.2 — Vérification des extraits avant lancement

La préparation contrôle les questions retenues avant de transmettre la partie au serveur. Les extraits défaillants sont nommés. Pour les sélections génériques, un titre compatible de la même sélection est essayé à la place et le remplacement est signalé. Les formats à contraintes propres (Bingo, Frise, Reprises, Cinéma et Pochettes) conservent leurs contrôles dédiés ; si un titre retenu devient indisponible au dernier contrôle, la préparation signale le manque afin de préserver la cohérence de la partie. Les liens et métadonnées ne sont pas écrasés.

Le navigateur précharge au plus le prochain extrait de la liste en mémoire, sans interrompre la lecture en cours. Le démarrage de la manche vérifie la lecture réelle de son extrait. Le mixage existant permet de régler l’extrait, l’ambiance et les effets séparément. Aucun extrait n’est ajouté au stockage durable.

Le préchargement, la réutilisation d’une requête et l’échec sans retour au vieux son sont couverts par des tests. Une simulation de préparation vérifie le remplacement et le signalement d’un titre indisponible. Restent à vérifier le comportement avec les extraits réels du fournisseur, la régie et la TV sur Batocera. La relance ou le remplacement au milieu d’une partie restent dans le lot reporté du chantier 2.

Les étapes 6.3, 6.4 et 6.5 restent ouvertes pour une passe complète, une charge prolongée aux paliers demandés et les appareils réels.

### 6.3 — Parcours fonctionnels automatisés

Priorité haute. Constat : Blind test, Reprises, Cinéma musical et La bonne pochette disposaient de tests de préparation et de manche, avec une couverture plus limitée du classement à la fin d’une partie. Solution validée pour le contrôle qualité : ajouter un scénario complet de trois manches par jeu, de la génération des questions au résultat final. Les règles et les interfaces restent celles du jeu existant.

| Parcours | Scénario vérifié |
| --- | --- |
| Blind test, Reprises, Cinéma musical, La bonne pochette | Génération, réponse masquée avant révélation, bonnes et mauvaises réponses, absence, fin de partie, première place partagée et points de soirée. |
| Bingo, Frise, Dernier survivant, Maillon faible, Tyrolien | Tests existants rejoués jusqu’au résultat, avec les cas propres à chaque jeu : paliers, votes, ordre chronologique, éliminations, attaque et chute. |
| Soirée et serveur Node | Tests existants rejoués : inscription, avatars, équipes, roulette, vote, playlists, jokers, statistiques, distinctions, interruptions, reconnexion, persistance des archives et reprise après redémarrage. |
| Export d’archive | Gestionnaire du bouton exécuté avec une archive fictive : déclenchement du téléchargement, nom de fichier, type JSON, contenu lisible identique à la source et libération du lien temporaire. |

Statut : testé en environnement isolé. Résultat : 128 tests réussis sous Node.js 24.22.3. Les scénarios des jeux vérifient le moteur, et le test serveur vérifie un parcours entre plusieurs clients WebSocket. Les données des soirées réelles sont hors de cet environnement.

Limites : contrôle visuel des podiums et téléchargement dans un navigateur réel à effectuer, ainsi que la lecture des extraits réels, la compatibilité Batocera avec Node.js 22 et les vérifications sur appareils. Les paliers de charge prolongée relèvent de 6.4. La validation définitive reste ouverte.

### 6.4 — Tests de charge du serveur local

Priorité haute. Le contrôle existant s’arrêtait après une question et omettait les paliers de 3 et 20 joueurs. Le script couvre désormais les huit paliers demandés, avec trois manches jusqu’à 200 joueurs et quinze manches à 300 joueurs par défaut. Une option permet de prolonger l’essai. Le scénario ouvre les connexions de la régie, de la TV et des joueurs, déclenche un envoi simultané des réponses, vérifie la confirmation de chaque réponse, compare les révisions de la régie et de la TV, puis passe à la manche suivante jusqu’au résultat final. Il coupe et rétablit une connexion toutes les trois manches et vérifie l’identité et l’heure de fin de la question après reconnexion.

Le test tourne sur un port local libre et utilise des données temporaires par palier. Le serveur et les clients WebSocket simulés partagent un processus Node.js. La mémoire et le temps CPU incluent donc les deux. La confirmation est mesurée du début de la rafale jusqu’à sa réception par le client ; le délai de la régie et de la TV court jusqu’à la réception de l’état incluant toutes les réponses, avec le regroupement des mises à jour déjà prévu par le serveur. Une valeur p95 est atteinte par 95 % des confirmations ou des inscriptions mesurées.

```sh
node scripts/check-local-load.mjs
DECLIC_LOAD_ROUNDS=50 node scripts/check-local-load.mjs 300
```

Résultats du 29 novembre 2026 sous Node.js 24.22.3 sur Linux x64 (AMD EPYC 9V74), clients sur la boucle locale.

| Joueurs | Manches | Durée (s) | Réponses confirmées | Confirmation p95 (ms) | Régie max. (ms) | TV max. (ms) | Mémoire pic (Mio) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 3 | 12,4 | 9 | 2,8 | 77,9 | 78 | 132,8 |
| 10 | 3 | 12,4 | 30 | 7,1 | 78 | 78,1 | 118,2 |
| 20 | 3 | 12,4 | 60 | 17,4 | 78,2 | 78,3 | 114,2 |
| 30 | 3 | 12,4 | 90 | 35,7 | 78,4 | 78,6 | 130,7 |
| 50 | 3 | 12,4 | 150 | 77,7 | 80,6 | 80,9 | 156,4 |
| 100 | 3 | 12,8 | 300 | 261 | 265 | 265,3 | 268,7 |
| 200 | 3 | 13,9 | 600 | 709 | 714,2 | 714,8 | 336 |
| 300 | 15 | 124,9 | 4500 | 6939,5 | 7006,7 | 7007,4 | 623,6 |

Aucune erreur ni déconnexion imprévue sur les huit paliers. Les 12 reconnexions provoquées ont conservé l’identité et l’échéance de la manche. À 300 joueurs, l’inscription totalise 608 ms au p95, le délai de confirmation atteint 7 secondes, les données WebSocket reçues cumulent 773 Mio, et la mémoire résidente commune passe de 339 Mio en début de partie à 609 Mio en fin de partie avec un pic à 624 Mio.

Statut : testé avec des clients simulés. La capacité de 300 joueurs reste à valider. Le temps de réponse atteint 7 secondes en rafale, ce qui est trop long pour confirmer rapidement une réponse à un joueur. Piste à vérifier avant correction : contrôler le coût de construction et d’envoi des états après chaque réponse, notamment le traitement de l’historique alors que le joueur a surtout besoin de sa confirmation et de l’état courant. Aucune modification du moteur dans ce lot.

Limites : partie de 15 manches et 125 secondes à 300 joueurs. L’endurance au-delà de ce scénario, le Wi-Fi et les navigateurs réels, et les performances de Batocera sous Node.js 22 restent à mesurer. Les deux commandes permettent de reproduire la campagne et de prolonger le palier de 300 joueurs.

#### Diagnostic du délai à 300 joueurs

Le profil Node du 29 novembre 2026 couvre six manches à 300 joueurs sur la même machine. Les 1 800 réponses ont été confirmées, avec un p95 de 2,91 s et un maximum de 2,94 s. Ce scénario plus court sert à localiser le coût et complète la mesure de quinze manches.

Sur 39,2 s de profil, dont 24,8 s dans l’état inactif, le décodage V8 des données SQLite occupe environ 5,3 s et l’encodage 1,6 s. Ensemble, ils représentent environ 48 % des échantillons hors temps inactif. La fonction d’envoi des messages prend environ 0,8 s en temps propre. La mesure inclut l’inscription et les clients simulés. Elle pointe en priorité vers le stockage local.

Le trajet d’une réponse ordinaire charge le salon avant l’aiguillage du message, puis relit le salon dans la transaction de réponse. Une réponse acceptée réécrit le salon entier, historique compris. Proposition à valider : exploiter la seule lecture transactionnelle pour ces réponses, puis refaire le profil sur quinze manches. Si le délai reste élevé, isoler les données de manche mises à jour à chaque réponse des données historiques, en conservant une écriture atomique avant confirmation et la compatibilité avec les soirées existantes. Vérifier la reprise après redémarrage et rejouer les huit paliers avant publication d’un correctif.

Statut : diagnostic testé, correction proposée. Le moteur applicatif est celui du lot précédent. La capacité réelle sur Batocera et l’endurance restent ouvertes.

#### Première optimisation du traitement des réponses

Les réponses WebSocket des joueurs chargent le salon dans la transaction de validation. La lecture préalable redondante a été supprimée pour ce trajet. Le serveur conserve l’écriture validée avant l’envoi de la confirmation. Les autres actions utilisent leur trajet habituel.

La suite Node sous Linux x64 a passé ses 128 tests. La campagne de charge a été rejouée aux huit paliers sur le serveur Node isolé.

| Joueurs | Manches | Confirmations | p95 avant (ms) | p95 après (ms) | Régie max. après (ms) | TV max. après (ms) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 3 | 9 | 2,8 | 3,6 | 78,2 | 78,3 |
| 10 | 3 | 30 | 7,1 | 5,7 | 77,6 | 77,7 |
| 20 | 3 | 60 | 17,4 | 14,7 | 79,6 | 79,7 |
| 30 | 3 | 90 | 35,7 | 23,9 | 77,8 | 77,9 |
| 50 | 3 | 150 | 77,7 | 52,6 | 78,9 | 79 |
| 100 | 3 | 300 | 261 | 204,2 | 205,9 | 206,2 |
| 200 | 3 | 600 | 709 | 554 | 562,9 | 563,3 |
| 300 | 15 | 4500 | 6939,5 | 4843,2 | 4892,2 | 4892,9 |

À 300 joueurs, les quinze manches ont duré 108,7 secondes. Le p95 est passé de 6939,5 à 4843,2 ms, soit un recul de 30,2 %. Le délai maximum de confirmation est passé de 7000,9 à 4886,2 ms. Pic de mémoire du serveur et des clients simulés réunis : 615,1 Mio. La campagne ne signale ni erreur ni déconnexion imprévue. Les reconnexions provoquées ont conservé l’identité et l’échéance de la manche.

Statut : première optimisation testée avec des clients simulés. Le coût de réécriture de l’historique à chaque réponse reste une piste pour la suite. La capacité sur Batocera et l’endurance en soirée réelle restent à valider.

#### Stockage séparé des réponses en cours sur Node

Pendant une manche, une réponse qui conserve l’historique écrit un état courant séparé dans la transaction SQLite. La confirmation suit le commit SQLite. Pour reprendre une soirée, le serveur réunit l’état courant et l’historique du dernier état complet, en vérifiant l’identité et la révision de la partie. Une écriture complète, notamment à la révélation, remplace les deux états. Les bases existantes sont lues directement.

La suite existante a passé ses 128 tests. Le nouveau test de stockage a aussi réussi : transaction abandonnée, réponse confirmée retrouvée après réouverture de SQLite, historique conservé, puis sauvegarde complète et suppression du salon.

| Joueurs | Manches | Confirmations | p95 lecture unique (ms) | p95 stockage séparé (ms) | Régie max. (ms) | TV max. (ms) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 3 | 9 | 3,6 | 8 | 79,7 | 79,8 |
| 10 | 3 | 30 | 5,7 | 7,5 | 78,5 | 78,6 |
| 20 | 3 | 60 | 14,7 | 27,4 | 79,1 | 79,1 |
| 30 | 3 | 90 | 23,9 | 32,8 | 78,6 | 78,9 |
| 50 | 3 | 150 | 52,6 | 62,4 | 78,1 | 78,2 |
| 100 | 3 | 300 | 204,2 | 220,7 | 224,7 | 225,2 |
| 200 | 3 | 600 | 554 | 411,4 | 416,2 | 416,6 |
| 300 | 15 | 4500 | 4843,2 | 2940,1 | 2995,1 | 2995,8 |

À 300 joueurs, campagne de 96,1 secondes, maximum de confirmation 2989,2 ms, pic mémoire serveur et clients de 566,6 Mio. Aucune erreur ni déconnexion imprévue sur les huit paliers.

Retour à la version précédente : effectuer le changement entre deux manches, après la révélation, ou au salon. Une ancienne version sait lire l’état complet mais ignore le nouvel état des réponses en cours.

Statut : testé sur Linux sous Node.js 24 avec des clients simulés. La validation sur Batocera avec Node.js 22, les appareils réels et l’endurance en soirée restent ouvertes.
