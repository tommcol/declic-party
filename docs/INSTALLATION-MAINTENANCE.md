# Installation et maintenance — Déclic Party

## Windows

Ouvrir GitHub > Actions > Installateur Windows > dernière exécution réussie > Artifacts > Declic-Party-Setup. Décompresser le ZIP et lancer Declic-Party-Setup.exe. L'installateur n'est pas signé : contrôler sa provenance (dépôt officiel).
L'installateur utilise Git et Node.js (22.12 minimum), les installe via WinGet si absents, clone show-experience et crée le raccourci Bureau. Une connexion Internet est requise. Si WinGet est indisponible, installer les prérequis officiels manuellement. Autoriser Node.js sur le réseau privé uniquement. Le navigateur s’ouvre après le démarrage du serveur.

Logiciel : %LOCALAPPDATA%\Programs\Declic Party\app. Données : %LOCALAPPDATA%\Declic Party\donnees et donnees-repetition. Sauvegardes : %LOCALAPPDATA%\Declic Party\sauvegardes. Dossiers média créés dans Documents\Declic Party ; sélectionner leurs chemins dans Music Studio. Les MP3 ne sont pas téléchargés depuis GitHub. FFmpeg/FFprobe sont nécessaires pour les fonctions avancées d'analyse et d'extrait local ; ils ne sont pas installés par ce premier installateur. Le désinstallateur enlève les raccourcis et les fichiers de lancement, conserve le dépôt cloné et les données/médias. Ne jamais supprimer manuellement les données sans sauvegarde.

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

Six tests Node ciblés réussis sous Linux (contrôle d’accès, verrouillage, mise à jour Git simulée et restauration après échec), ainsi que la vérification syntaxique ; compilation Windows via GitHub Actions. L'installation réelle Windows, la migration du service Batocera et la restauration en conditions réelles restent à valider sur matériel.
