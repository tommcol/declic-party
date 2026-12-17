# Soirée temporaire — gestion locale

## Comportement
- Le serveur conserve la soirée gérée et ses états téléphone/USB dans SQLite.
- Création ou remplacement atomique via le journal technique `pending`. L'ancien salon, ses alarmes et accès sont supprimés sans nouvelle archive lors d'une clôture ou d'un remplacement confirmé.
- L'accueil propose uniquement de créer, ou reprendre/abandonner et créer. Le bilan de la partie courante, le classement, le podium et les distinctions restent disponibles avant la clôture.
- Le serveur local n'accepte pas une nouvelle soirée si un autre profil animateur en conserve déjà une. En cas d'anciennes données multiples, aucune soirée récupérable n'est supprimée arbitrairement : les clôturer depuis leurs profils respectifs.
- Une présence de régie par onglet est renouvelée toutes les 8 s, expire après 30 s, et n'est pas restaurée au démarrage. L'accès à Music Studio est indépendant de l'existence d'une sauvegarde. Une fermeture normale ou le retour à l'accueil libère la présence ; en cas de panne réseau, elle expire. Un traitement musical réellement actif reste protégé.
- Les règles, échéances et scores des jeux restent inchangés : une manche non mise en pause peut arriver à échéance pendant une interruption. La reprise conserve les décisions et les points déjà enregistrés.
- Les filtres intelligents basés sur les résultats n'utilisent plus les soirées clôturées. Ils peuvent exploiter les réponses réelles de la soirée récupérable.

## Migration et retour arrière
Lors de la première ouverture de données contenant des archives, le serveur crée une copie cohérente de `rooms.sqlite` avec VACUUM INTO : `rooms-before-history-removal-<timestamp>.sqlite` dans le dossier de données. Le fichier est limité aux droits du propriétaire. La suppression transactionnelle cible uniquement `archive-index` et les clés `archive:*` des acteurs animateurs. Cette copie de sécurité n'est pas exposée par l'application.
Les bibliothèques SQLite musicales et tous les médias, playlists, vérifications et analyses ne sont pas modifiés par la migration.
Pour un retour arrière complet, arrêter le serveur et suivre [la procédure Batocera](../BATOCERA-VALIDATION.md) avec la sauvegarde pré-mise à jour. Ne jamais écraser une base pendant que le serveur fonctionne.

## Vérification
Tests automatisés : intégration serveur Node (redémarrage, scores, téléphone et TV, clôture, disponibilité Music Studio), cycle de vie, migration et sauvegarde réelle SQLite, protections et file d'automatisation, jeux. Le scénario navigateur dédié est ajouté à GitHub Actions. Les essais sur le matériel Batocera restent à effectuer.
