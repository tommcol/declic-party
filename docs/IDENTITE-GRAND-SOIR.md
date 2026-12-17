# Identité Déclic Party — Grand Soir
Chantier du 17 décembre 2026 — branche show-experience, serveur local.

## Visuel et fonctionnement
- Le fichier officiel « Logo 3D « DÉCLIC PARTY Grand Soir ».png » validé par le créateur est converti en WebP sans perte : dimensions 1671 × 941, pixels RGBA comparés à l'original, transparence comprise. Une seule ressource publique : `public/grand-soir-logo.webp`.
- Accueil régie : logo central et accès existants conservés, sans nouvelle étape.
- TV : décor 2,5D noir et or, projecteurs, halo, particules, reflets masqués et égaliseur décoratif silencieux. Référence 1920 × 1080 conservée, aucun bouton visible en attente. Transition courte à la sortie. Aucun moteur 3D ajouté.
- L'état partagé par le serveur local détermine l'affichage indépendamment de la page de régie. Une salle vide et la préparation ordinaire donnent l'attente. Les annonces explicites de règles, inscriptions (QR et code), équipes, roulette et cérémonies demeurent prioritaires. La navigation pendant un jeu actif ne le coupe pas.
- La clôture de la soirée ramène l'attente ; le podium demeure jusqu'à la clôture ou la préparation suivante. La cérémonie publique est mémorisée pour l'actualisation TV.
- Le serveur local découvre une soirée active, téléphone ou USB, même si la TV démarre avant la régie. Si plusieurs soirées distinctes sont actives, la TV ne choisit pas arbitrairement : ouvrir la TV depuis la régie voulue. Plusieurs écrans d'une même soirée sont pris en charge.
- La découverte LAN ne transmet ni jeton de régie ni bonne réponse non révélée. Elle ne modifie pas les parties. L'audio conserve le routage existant ; aucun transfert audio interappareils supplémentaire n'est introduit.
- Raccourcis : Q pour alléger les animations, F ou F11 pour le plein écran, S pour la commande son existante. Les préférences système de mouvement réduit sont respectées.

## Contrôle qualité
- Compilation : réussie.
- Tests automatisés : quatre nouveaux tests d'état, de rendu et de persistance réussis. Suite générale : 342/343 réussis ; un test existant (`tests/quiz.test.mjs`, conservation des joueurs au changement de jeu) échoue avec `karaokeActive is not defined`. Le même échec a été reproduit sur le commit antérieur dc117e0e61099fbb7e033c672611d3cc545f4ba2.
- Parcours vérifié avec serveur Node local, Chromium et deux contextes TV indépendants (1280×720, 1024×768), régie et téléphone simulé : attente avant régie, préparation, règles, QR et inscription réelle, lancement via API, navigation régie, actualisation, reprise, révélation, podium et actualisation, clôture, USB. Aucune erreur JavaScript observée pendant ce parcours.
- Pas de test sur la télévision physique, Windows ou Batocera du créateur ; pas de benchmark de performance sur son processeur ni de validation 300 joueurs. Le mode allégé devra être essayé sur sa machine. La coupure réseau physique prolongée n'a pas été simulée ; la logique garde l'affichage précédent sur erreur réseau.

## Mise à jour locale
Dans le dossier de l'installation existante, vérifier `git status --short`, puis `git switch show-experience` et `git pull --ff-only origin show-experience`. Redémarrer le serveur habituel avec son répertoire de données inchangé. Aucune nouvelle dépendance. Si des modifications locales sont signalées, ne pas les effacer ; demander assistance.
Essayer l'adresse TV habituelle, puis le cycle attente → lancement → partie → podium → clôture, avec plusieurs écrans si possible.
Retour arrière : annuler le commit de ce chantier par revert sur show-experience, sans effacer les données ni réécrire l'historique.

## Correctif du QR code TV
- Le logo reste présent en attente ; dès que la TV reçoit un salon téléphone actif, le QR code et le code d'invitation apparaissent à droite. Le QR est masqué sans salon ou en USB.
- Les règles affichent une invitation discrète ; le retour au salon restaure le grand QR code.
- En jeu, la régie peut afficher ou masquer le QR avec le bouton situé près d'Écran TV. La commande réservée à l'animateur transite par le serveur local et est restaurée lors d'une reconnexion TV. Aucun changement de scores, règles ou audio.
- Le menu Historique résiduel est retiré ; aucun accès aux données musicales n'est modifié.
- Pour que le QR ouvre le serveur sur un téléphone, utiliser l'adresse réseau locale de Déclic Party sur l'écran TV (pas localhost). Le test sur la télévision physique et le scan par un téléphone restent à effectuer.
- Vérifications de ce correctif : suite Node 348/348 réussie ; cas QR attente/règles/jeu/USB et commande réservée à l'animateur, propagation à deux connexions TV indépendantes et restauration du réglage à la connexion. Le scénario Playwright `tests/browser-tv-invitation.mjs` est préparé, mais Chromium est absent de l'environnement actuel : le rendu final et le scan ne sont donc pas validés ici.
