# Correctifs expérience joueur — 8 décembre 2026

Lot 1 : bingo 40 extraits / cartons 16, bonus 100/150/200/300, pas de série sur le nouveau bingo, compatibilité 16 pour anciennes parties ; choix QCM conservé, boutons tactiles 2×2, frise verticale, pochettes masquées avant le départ, premier ajustement typographique TV. Test unitaire ajouté (non exécuté localement).

À poursuivre : reproduction à deux du Tyrolien et Maillon faible en répétition, accusés de réception et stabilité du DOM sur réseau actif, audio cast réel et effets cartoucheur, correspondances Covers vérifiées, démonstrations pédagogiques et revue de chaque écran. Ne pas considérer les tests humains validés sans essai réel.

Lots 2–3 : retour du test Vinyl Factory (contrat de données préservé), contrôle TV adapté à la scène alpine plein écran, test de répétition cohérent avec l’archivage du cinéma, mode répétition humaine et figurants complémentaires, accusé audio TV et routage des effets, protection des appuis, exemples de règles, extension initiale des correspondances Covers (disponibilité audio à vérifier). Vérification CI nécessaire. Démonstrations animées complètes et audit visuel réel restent à réaliser.

## Révélation QCM
Cartes A–D mutualisées en direct et au verdict TV, en conservant l’ordre des réponses. Compteur, pourcentage des votes identifiés, absents séparés et choix anciens inconnus signalés. Les participants éliminés hors classement ne sont pas inclus dans le récapitulatif compétitif. Les pochettes gardent quatre images, la frise et le bingo gardent leurs propres indicateurs. Test unitaire et scénario Chromium ajoutés. Correction de l’assertion obsolète du nom de l’animation alpine.

## Démonstrations pédagogiques
Trois étapes visuelles animées par jeu actif, affichées sur le plateau des règles, avec exemple fictif et sans action sur le moteur de partie. Le plateau des règles utilise le résumé complet. Les modules client sont ajoutés au manifeste de compilation. L’animation est neutralisée en mode mouvement réduit. Ce sont des démonstrations pédagogiques graphiques, pas encore des scènes cinématiques intégrales.

Commande audio TV rendue accessible sur la page qui encadre le canvas 16:9 (hors mode moniteur), avant le plein écran. La touche S reste disponible dans le canvas. Vérifier physiquement le cast et l’autorisation audio du navigateur.

## Décisions du deuxième essai utilisateur
Tous les lots précédents validés, sans nouvelle validation intermédiaire. Nouveau Maillon faible : cycles de six, barème fixe par position 80/90/100/110/120/130, sécurisation à la révélation (les anciens salons conservent leurs règles jusqu'à la fin). Frise : retour correct/incorrect et bilan chronologique intégral personnel. Tyrolien : individuel 2–6 ou équipes, aucune montée si toutes les équipes sont à 100 %, objectif de rester en bas. Intitulés cinéma selon sélection, suppression du cadre de révélation cinéma, sélection musicale vidée lors du changement de playlist pour rejouer, jukebox pour les tirages musicaux. Reste à traiter : animateur-joueur sans fuite de réponse, bingo QCM, métadonnées des œuvres, pochettes manquantes, rejouer/roulette et mode automatique de bout en bout, animations/victoires, départage des parties longues, régie et sons. Les tests de ce lot sont à contrôler sur Actions.

## Nouveau Bingo QCM
Les nouvelles parties utilisent le QCM pour tous, 50 + rapidité sur le carton, 20 si bonne réponse hors carton, zéro si erreur ou absence, et marquage automatique. Les anciens salons restent compatibles. Le Bingo bénéficie aussi du verdict TV QCM et des intitulés d’œuvres quand la sélection est audiovisuelle. Tests spécifiques ajoutés.

## Animateur-joueur
Association d’un pseudo depuis le salon ou la régie avant la partie, conservée entre jeux. Régie dédiée sans détail de la manche, suivi réduit au compteur. Commandes téléphone autorisées uniquement au participant désigné et contrôlées par le serveur (révélation quand tous les joueurs en lice ont répondu, puis suite, vote et animation alpine respectés). Les données techniques restent disponibles dans le navigateur hôte pour la lecture audio ; il s’agit d’une protection d’interface, pas d’une protection contre un animateur inspectant le code. Tests unitaires ajoutés, scénario physique à tester. Contrats de tests de la frise et du choix personnel des éliminés alignés sur les règles validées.

## Tyrolien : cérémonie et parties longues
Le plateau alpin reste à 1920 × 1080 jusqu’à la fin. Victoire du participant ou de l’équipe la plus basse, classement collectif séparé du podium individuel de la soirée. Conservation du nœud DOM de la montagne pendant les actualisations d’un même verdict, et rattrapage temporel sans rejouer une animation terminée. Après 20 manches, le plus bas l’emporte ; en cas d’égalité des plus bas, départage sur 5 secondes, par taux de réussite puis vitesse. Égalité parfaite : extrait supplémentaire. Le nombre 20 est un choix de conception à ajuster si nécessaire. Tests unitaires et navigateur ajoutés.

## Commandes communes : passer et recommencer
Bouton « Passer l’extrait · sans pénalité » accessible depuis les régies manuelle, automatique et animateur-joueur. Annulation de la manche sans points ni pertes de vie ni remise à zéro du capital à risque. Le Bingo replace le titre à la fin de la pioche, en préservant les cartons, et change l’identifiant public du tirage pour refuser une réponse tardive. Sur le dernier tirage, le passage est désactivé (aucun autre extrait à jouer). Le barème/cycle du Maillon faible suit les extraits effectivement révélés. Revenir au choix du jeu, rejouer et lancer la sélection aléatoire depuis la fin d’un jeu remet à zéro la sélection musicale, sans supprimer les favoris ni les scores de soirée.

## Éliminations et parties longues
Le Tyrolien rejoint le Maillon faible et le Dernier survivant : après élimination, les réponses restent possibles mais les points sont isolés du score compétitif, conservés dans le bilan et dans l’archive de la partie. Les anciens salons alpins restent compatibles. Le Maillon faible reçoit les statistiques de vote agrégées par le serveur (la confidentialité des historiques individuels est conservée). Dernier survivant : plafonds de réponse 30/20/10 puis 5 secondes ; départage à la 15e manche ou au dernier extrait prévu, justesse puis rapidité. Si aucun départage n’est possible et que la réserve initiale est épuisée, un extrait du stock déjà chargé est rejoué avec un nouvel identifiant. Ce recyclage est un choix de continuité pour éviter un résultat arbitraire.
