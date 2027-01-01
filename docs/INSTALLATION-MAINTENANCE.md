# Installation et maintenance — Déclic Party

## Windows

Ouvrir GitHub > Actions > Installateur Windows > dernière exécution réussie > Artifacts > Declic-Party-Setup. Décompresser le ZIP et lancer Declic-Party-Setup.exe. L'installateur n'est pas signé : contrôler sa provenance (dépôt officiel).
La version 2 pour Windows x64 inclut le jeu, ses dépendances, Node 22, Git, FFmpeg et FFprobe. Aucun téléchargement au premier démarrage. Internet reste nécessaire pour les mises à jour et les services en ligne. Relancer le programme d’installation répare les raccourcis et les outils. Une copie existante du jeu est conservée et se met à jour depuis la console. Autoriser Node.js sur le réseau privé uniquement. Fermer toute ancienne instance Windows avant installation ou lancement. Le raccourci Bureau ouvre la console de gestion locale à http://127.0.0.1:3099 et lance Grand Soir (3101) ainsi que Solo / Répétition (3102). La console de gestion n’est pas accessible sur le réseau. Les joueurs utilisent l’adresse IP locale du PC et le port 3101. Garder la fenêtre de démarrage ouverte.

Logiciel : %LOCALAPPDATA%\Programs\Declic Party\app. Données : %LOCALAPPDATA%\Declic Party\donnees et donnees-repetition. Sauvegardes : %LOCALAPPDATA%\Declic Party\sauvegardes. Dossiers média créés dans Documents\Declic Party ; sélectionner leurs chemins dans Music Studio. Les MP3 ne sont pas téléchargés depuis GitHub. FFmpeg/FFprobe sont nécessaires pour les fonctions avancées d'analyse et d'extrait local ; ils sont fournis avec le jeu. Le désinstallateur enlève les raccourcis et les fichiers de lancement, conserve le dépôt cloné et les données/médias. Ne jamais supprimer manuellement les données sans sauvegarde.

### Connexion des téléphones

La régie et la TV peuvent rester ouvertes via localhost. Le QR et le lien copié annoncent automatiquement une adresse IPv4 privée du PC (priorité aux interfaces physiques) et le port de la partie. En l’absence d’adresse détectée, aucun QR localhost inutilisable n’est proposé. Connecter tous les appareils au même réseau local, autoriser Node.js uniquement sur le profil réseau privé du pare-feu Windows si demandé, puis actualiser la TV/régie après un changement de réseau. Si plusieurs interfaces physiques sont actives, vérifier que l’adresse annoncée appartient au réseau des joueurs. Ne pas désactiver le pare-feu ni ouvrir de port Internet.

### Console Windows

- Démarrer / arrêter / redémarrer les deux espaces ensemble ; arrêt refusé si une soirée ou un traitement est actif. Les journaux de la session contiennent notamment les codes Music Studio. Les anciennes lignes restent visibles pendant la session de gestion.
- Rechercher et installer une mise à jour GitHub depuis la console, avec la sauvegarde et le retour arrière automatiques existants. La mise à jour ne remplace pas l’installateur ou le raccourci lui-même ; réinstaller le fichier Setup si nécessaire, après mise à jour de l’ancienne instance et arrêt complet.
- Arrêter proprement avant une sauvegarde manuelle ou restauration. Les deux répertoires de données sont copiés, y compris les fichiers SQLite et WAL éventuellement présents. Les copies manuelles sont identifiées par date et révision Git. Seules celles de la révision actuelle sont restaurables depuis cette interface ; les sauvegardes automatiques de mise à jour restent gérées par le lanceur. Les données précédentes restent dans des répertoires `-before-restore-*`. En cas d’arrêt anormal ou d’erreur de restauration, vérifier les journaux et les répertoires avant de redémarrer.
- Les médias externes et les dossiers MP3 ne sont pas inclus ; les sauvegarder à part. Ne pas utiliser en parallèle un autre lanceur avec les mêmes répertoires de données. Le catalogue Windows est indépendant de Batocera ; transférer les données avec une procédure séparée après arrêt des deux serveurs.

## Batocera (installation existante)

Le démarrage actuel reste compatible. Pour activer l'installation automatique depuis l'interface, le service doit utiliser scripts/launcher.mjs et non dev.mjs directement. Cette migration est volontaire et doit être faite après fermeture de toutes les soirées, sur la console Batocera. Vérifier les chemins existants, conserver les paramètres et une copie du service actuel. Le script scripts/batocera-maintenance-service.sh est adapté aux chemins documentés dans le dépôt. Si le service réel a été personnalisé, ne pas le remplacer aveuglément. Après avoir récupéré cette version, lancer depuis la console Batocera :

```sh
sh /media/NO_LABEL/serveur/debian/opt/applications/declic-party/scripts/enable-batocera-maintenance.sh
```

Ce script ne remplace le service que s’il correspond exactement au modèle historique et si les deux espaces sont au repos. Il sauvegarde le service et le restaure si le serveur ne redémarre pas. Le code de maintenance distante est affiché dans /userdata/system/declic-party.log. Ce changement est à tester sur la tour.

## Utilisation

Paramètres et outils > Version et mises à jour > Rechercher les mises à jour. La révision Git locale et distante est comparée. L'installation nécessite le lanceur supervisé. Sur un PC à distance du serveur, saisir le code de maintenance affiché dans le journal ; depuis localhost, aucun code n'est nécessaire. L'interface bloque les installations si une soirée est ouverte (même suspendue), si des traitements locaux sont en cours ou si le dépôt comporte des changements locaux. Fermer également les répétitions. La recherche ne modifie aucun fichier. Aucune installation automatique en arrière-plan.

Le lanceur arrête les serveurs proprement, vérifie que la révision distante est toujours celle confirmée et qu'elle succède à la version actuelle, copie les répertoires de données hors du dépôt, avance Git sans écraser un changement local, réinstalle les dépendances, puis redémarre le serveur. En cas d'échec après modification, il revient à la révision précédente et restaure la sauvegarde, en conservant la copie de données de la version échouée. Les dossiers MP3 externes ne sont pas modifiés. Le journal de la console indique le résultat ; actualiser la page et vérifier la version. Les sauvegardes peuvent être volumineuses : vérifier l'espace disponible. Si une restauration échoue, le lanceur s'arrête pour éviter d'aggraver la situation.

## Validation

La recette ciblée Linux couvre le contrôle d’accès, le verrouillage, la mise à jour Git simulée, la restauration après échec, et le nouveau gestionnaire (démarrage, arrêt, sauvegarde et restauration). La compilation de l’EXE et les tests Windows sont confiés à GitHub Actions ; l’installation réelle sur le PC de Thomas et la migration du service Batocera restent à valider sur matériel.
