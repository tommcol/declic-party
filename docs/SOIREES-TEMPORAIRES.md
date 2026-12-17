# Soirée temporaire — gestion locale

## Comportement
- Le serveur conserve la soirée gérée et ses états téléphone/USB dans SQLite.
- Création ou remplacement atomique via le journal technique `pending`. L'ancien salon, ses alarmes et accès sont supprimés sans nouvelle archive lors d'une clôture ou d'un remplacement confirmé.
- L'accueil propose uniquement de créer, ou reprendre/abandonner et créer. Le bilan de la partie courante, le classement, le podium et les distinctions restent disponibles avant la clôture.
- La régie détecte la soirée récupérable du serveur indépendamment du navigateur. Les participants, les scores, les jetons et les états USB ne sont ni transférés ni réinitialisés. Si plusieurs anciennes soirées subsistent, les opérations interrompues sont terminées d'abord, puis les soirées sont proposées par date décroissante, sans suppression arbitraire.
- Sur le réseau local de confiance, cliquer sur « Reprendre la soirée » ou confirmer son abandon suffit, même depuis un nouveau navigateur : aucun code de configuration distante n'est demandé. Le serveur vérifie l'adresse réelle de la connexion (réseau privé, lien local ou boucle locale), conserve le contrôle d'origine et de session, puis mémorise l'autorisation de la régie. Un accès extérieur nouvellement ouvert ne peut pas récupérer la soirée sans un jeton animateur déjà connu. Ce choix simplifie l'utilisation mais tout appareil du réseau local pouvant ouvrir la régie peut demander cette récupération : ne pas exposer le serveur à Internet. Le code de configuration distante de Music Studio et les bibliothèques musicales par profil restent inchangés.
- Les commandes de l'accueil sont centrées sur une ou deux colonnes selon la présence d'une soirée, avec affichage sur une colonne sur petit écran.
- Une présence de régie par onglet est renouvelée toutes les 8 s, expire après 30 s, et n'est pas restaurée au démarrage. L'accès à Music Studio est indépendant de l'existence d'une sauvegarde. Une fermeture normale ou le retour à l'accueil libère la présence ; en cas de panne réseau, elle expire. Un traitement musical réellement actif reste protégé.
- Les règles, échéances et scores des jeux restent inchangés : une manche non mise en pause peut arriver à échéance pendant une interruption. La reprise conserve les décisions et les points déjà enregistrés.
- Les filtres intelligents basés sur les résultats n'utilisent plus les soirées clôturées. Ils peuvent exploiter les réponses réelles de la soirée récupérable.

## Migration et retour arrière
Lors de la première ouverture de données contenant des archives, le serveur crée une copie cohérente de `rooms.sqlite` avec VACUUM INTO : `rooms-before-history-removal-<timestamp>.sqlite` dans le dossier de données. Le fichier est limité aux droits du propriétaire. La suppression transactionnelle cible uniquement `archive-index` et les clés `archive:*` des acteurs animateurs. Cette copie de sécurité n'est pas exposée par l'application.
Les bibliothèques SQLite musicales et tous les médias, playlists, vérifications et analyses ne sont pas modifiés par la migration.
Pour un retour arrière complet, arrêter le serveur et suivre [la procédure Batocera](../BATOCERA-VALIDATION.md) avec la sauvegarde pré-mise à jour. Ne jamais écraser une base pendant que le serveur fonctionne.

## Vérification
Tests automatisés : intégration serveur Node (redémarrage, scores, téléphone et TV, clôture, disponibilité Music Studio), cycle de vie, migration et sauvegarde réelle SQLite, protections et file d'automatisation, jeux. Le scénario navigateur dédié est ajouté à GitHub Actions. Les essais sur le matériel Batocera restent à effectuer.
