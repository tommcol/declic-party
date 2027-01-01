# Journal des décisions

## 1er janvier 2027 — Préparation des huit jeux musicaux

Une même opération pilote la progression, les délais et l’annulation des contrôles manuels et du lancement. Un nouvel essai réinitialise le cache audio. L’annulation cesse dès que la création de partie est envoyée au serveur. Les seuils restent propres aux jeux.

## 1er janvier 2027 — Préparation du Tyrolien

Le Tyrolien accepte les petites sélections permettant de construire un QCM. Une piste audio jouable suffit si quatre réponses distinctes existent dans la sélection. Réserve facultative, contrôle de 8 secondes par URL et de 45 secondes pour la préparation avant création du salon.

## 1er janvier 2027 — Bonus du Maillon faible

Maillon faible, barème retenu pour les cycles de six extraits. Le risque récompensé est le nombre de bonnes réponses gardées sans banque. Proposition appliquée de 10 % par réussite supplémentaire avec plafond de 50 %. Aucun bonus lié à la seconde du clic.

## 1er janvier 2027 — Fin du Tyrolien par élimination

Seule l’élimination détermine le résultat du Tyrolien. Suppression du départage à la vingtième manche et du raccourcissement du délai. Réutilisation des seuls extraits préparés après un tour complet. L’arrêt manuel reste possible.

## 1er janvier 2027 — Sources musicales et Tyrolien

Chaque équipe active avec une erreur ou une absence monte une seule fois. La manche reste neutre si personne ne répond. Le temps limite la réponse. Quatre manches parfaites de suite en étant seul en tête déclenchent le bonus si activé. Les chutes simultanées partagent leur rang. Les filtres de la régie utilisent les métadonnées existantes.

## 1er janvier 2027 — Retrait des buzzers USB

Les parties se jouent sur téléphone. Le buzzer tactile du Blind Test reste disponible, ainsi que les sorties audio USB. Les anciens états de buzzers USB ne sont plus jouables et ne pilotent plus la TV. Les données existantes restent lisibles pour l’historique.

## 1er janvier 2027 — Réponses au clic

Sur téléphone, le choix combiné du Blind Test et du Tyrolien alterne les questions titre et artiste en QCM. Une ancienne question écrite combinée conserve ses choix de titres. La connexion et les buzzers restent inchangés.

## 1er janvier 2027 — Tyrolien

Une erreur individuelle suffit pour exposer son équipe. Parmi les équipes en faute, seule celle dont le temps moyen de tous les membres est le plus long monte. Une réponse manquante compte pour la durée maximale, un silence général laisse les positions intactes. Tirage au sort entre les plus lents à égalité. Les séries d’attaque et le départage final gardent leur classement distinct.

## 31 décembre 2026 — Karaoké autonome

Accès hors score dans le sélecteur. Lecture intégrale sur la régie avec voix originale, QR temporaire distinct du salon et validation par l’animateur. La file reste en mémoire pendant la séance.

## 1er janvier 2027 — Music Studio, sources de secours

Ne pas bloquer les fournisseurs indépendants lorsque MusicBrainz est limité ; distinguer la date d’édition proposée de l’année originale. Ajouter OMDb en dernier recours, seulement avec clé locale volontaire, sans API Poster payante ni recherche IA. Conserver les visuels validés et ne pas traiter le catalogue de production pendant le développement.

## 31 décembre 2026 — Music Studio

L’ISRC est vérifié indépendamment de la pochette. Une réédition ne remplace pas l’album choisi. Les résultats MusicBrainz négatifs ou ambigus des reprises expirent après 30 jours. La validation de la paire reste manuelle.

| Date | Décision | Motif et conséquence |
|---|---|---|
| 31 décembre 2026 | Distinguer le rôle, la conduite automatique et l’espace d’essai. | Désignation explicite sur téléphone. Prélecture des références du prochain jeu sans lecture audio anticipée. Barème de soirée inchangé. |
| 31 décembre 2026 | Garder les indications en direct dans la régie manuelle. | Exploiter les réponses existantes sans service externe, sans diffusion TV et sans changer les règles. |
| 30 novembre 2026 | Travailler sur show-experience à partir de e87812e9 | La comparaison Git confirme 79 commits d’avance et zéro retard. main est à 1d88691e. Une automatisation héritée sur main peut fusionner de futurs changements vers show-experience. Toute intervention sur celle-ci implique main et reste ouverte. |
| 30 novembre 2026 | Attendre le départ de la régie après préparation de l’extrait du Tyrolien | Un enchaînement automatique prépare la question suivante. Le chrono attend le signal pour la question courante. En régie, l’animateur peut réessayer ou passer l’extrait. |
| 30 novembre 2026 | Conserver les manches anciennes dans la partie persistée | Le flux en direct reste limité à 20 manches. SQLite conserve les détails plus anciens et la régie reçoit les agrégats à la fin. |
| 30 novembre 2026 | Enregistrer une annulation comme un mouvement motivé | La correction initiale reste traçable et sa compensation ne peut être appliquée qu’une fois. Le barème et l’éligibilité de la soirée suivent le moteur existant. |
| 30 novembre 2026 | Compiler la version locale dans GitHub Actions | La recette cible Node 22 et SQLite. Le workflow n’effectue aucun déploiement. |
| 30 novembre 2026 | Persister les champs modifiés par les réponses dans SQLite | La confirmation suit toujours l’écriture. Les anciens enregistrements peuvent encore être relus. La confirmation compacte va directement au socket qui a envoyé la réponse. |
| 30 novembre 2026 | Retrouver les titres joués depuis l’historique de soirée | Une autre régie peut reprendre la sélection avec ces titres. Lorsque le nombre d’inédits est insuffisant, le catalogue propose le repli existant avec un avertissement. |
| 30 novembre 2026 | Réutiliser la préparation réelle pour les neuf jeux de répétition | Les figurants utilisent le serveur isolé et les mêmes commandes que les joueurs. Le Blind test conserve un démarrage rapide avec mélodies intégrées. |
| 1er décembre 2026 | Adapter la consigne de régie à la mécanique du jeu | Le même emplacement rappelle l’action des joueurs pendant la fenêtre de réponse. Les messages du décompte, de la pause et du verdict restent pilotés par l’état de la manche. |
| 1er décembre 2026 | Reporter les essais sur Batocera | Décision du créateur. Les recettes Chromium et Node sont conservées avec leurs conditions et la validation sur installation réelle reste ouverte. |
| 1er décembre 2026 | Préciser le retour du Bingo et du Maillon faible sur smartphone | Le tirage peut afficher sa fermeture pendant l’attente du verdict. Les points gagnés dans une manche du Maillon faible portent la mention « à risque » tant qu’ils alimentent le capital non sécurisé. Le calcul du score reste dans le moteur. |
| 1er décembre 2026 | Utiliser le dialogue natif pour les fenêtres de régie | Le navigateur rend les commandes arrière inactives. Le titre sert de nom accessible, Tab reste dans la fenêtre et la fermeture restitue le focus au bouton d’origine. |
| 2 décembre 2026 | Continuer à répondre après élimination | Le créateur remplace le mini-défi par le QCM en cours au Dernier survivant et au Maillon faible. Le bilan personnel affiche les points de base validés à la révélation. Les réponses et le cumul sont isolés de la compétition. |
| 2 décembre 2026 | Préparer toutes les nouveautés du lot 4 dans une page autonome | Les neuf idées peuvent être essayées avec des données fictives. Les huit options qui attendent un accord n’ajoutent aucun parcours à l’application actuelle. |
| 26 décembre 2026 | Élargir le transfert IA externe au catalogue Music Studio, sans transfert audio | JSON v2 avec métadonnées, références et liens existants, sélection, contrôle de fraîcheur, protection des corrections et retour arrière. Les nouveaux médias sont proposés par identifiant Deezer puis vérifiés via les métadonnées du fournisseur ; aucune URL arbitraire et aucun remplacement automatique de média existant. |
| 26 décembre 2026 | Compléter l’installateur Windows existant sans remplacer les services Batocera | Gestion locale sur 3099, Grand Soir 3101 / répétition 3102 ; contrôle d’arrêt supervisé, sauvegardes manuelles hors dépôt, restauration limitée à la même révision et conservation des dossiers précédents. Réutilisation de la mise à jour existante. |
| 27 décembre 2026 | Mode de participation propre au jeu ; préparation audio au lancement plutôt qu’à la sélection | Les compositions restent disponibles ; l’animateur ne subit ni le mode précédent ni des vérifications répétitives. Le clic Question suivante prépare puis démarre la manche dès que les garanties audio sont réunies. La régie utilise sa fenêtre, seule la TV conserve le canevas fixe. |

## 29 décembre 2026 — Conduite des jeux

La sélection directe sur téléphone repart en individuel. Un jeu explicitement programmé conserve son format. La première place unique au temps moyen compte pour l’attaque même en cas de sans-faute général. Les Reprises utilisent des duos complets du catalogue et rendent la main à la régie lors d’une réécoute.
