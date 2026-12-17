# Déclic Party — Mise à jour et retour arrière sur Batocera

Cette procédure concerne l’installation **Studio TV** dans
`/opt/applications/declic-party-design`, avec Node.js 22 et le port **3101**.
Le serveur de référence du port 3000 peut continuer à tourner. Les données
Studio TV se trouvent dans `.declic-local` quand le lancement utilise la
commande ci-dessous.

## 1. Arrêter Studio TV et sauvegarder

Si Studio TV tourne au premier plan, appuyez sur **Ctrl+C dans son terminal**.
S’il est lancé par un service, arrêtez ce service avant la copie. Attendez le
retour de l’invite. La base SQLite et ses fichiers associés doivent être au repos.

Depuis le terminal **Batocera**, exécutez ce bloc. Il cherche l’installation
Studio TV et s’arrête si le dossier est ambigu ou si Git détecte des modifications
suivies. Si le chroot Debian n’a pas accès à `/dev/null`, le bloc lui rend les
périphériques de Batocera accessibles avec un montage de `/dev`. Il sauvegarde
le commit et les données avant la mise à jour.

```bash
(
  set -e
  shopt -s nullglob
  dossiers=(/media/*/serveur/debian/opt/applications/declic-party-design/.git)
  if [ "${#dossiers[@]}" -ne 1 ]; then
    printf 'Installations Studio TV trouvées : %s\n' "${#dossiers[@]}" >&2
    exit 1
  fi
  debian="${dossiers[0]%/opt/applications/declic-party-design/.git}"
  if [ ! -c "$debian/dev/null" ]; then
    mkdir -p "$debian/dev"
    mount --bind /dev "$debian/dev"
  fi
  test -c "$debian/dev/null"
  chroot "$debian" /usr/bin/env PATH=/opt/node22/bin:/usr/bin:/bin /bin/sh -ec '
    cd /opt/applications/declic-party-design
    test -z "$(git status --porcelain --untracked-files=no)"
    sauvegarde="$(mktemp -d /opt/applications/declic-party-sauvegarde-XXXXXXXX)"
    git rev-parse HEAD > "$sauvegarde/commit"
    if [ -d .declic-local ]; then cp -a .declic-local "$sauvegarde/donnees"; fi
    printf "Sauvegarde : %s\n" "$sauvegarde"
    git fetch origin show-experience
    if [ "$(git branch --show-current)" != show-experience ]; then git switch show-experience; fi
    git merge --ff-only FETCH_HEAD
    npm ci --omit=dev
    node --version
    git log -1 --oneline
    exec env DECLIC_DATA_DIR="$PWD/.declic-local" node dev.mjs --port 3101 --rehearsal-port 3102
  '
)
```

**Résultat attendu** — Node affiche « Déclic Party — serveur local » sur 3101.
Gardez ce terminal ouvert. Depuis un appareil sur le même Wi-Fi, ouvrez
`http://ADRESSE-IP-BATOCERA:3101/`. Ouvrez la TV depuis la régie pour recevoir
le bon code de soirée. Si 3101 est déjà occupé, relancez après avoir arrêté
l’ancienne instance Studio TV. Un avertissement Node sur SQLite expérimental
peut apparaître. Le bouton **Mode répétition** ouvre le port 3102 sur le même
appareil et utilise des données d’essai séparées. Si ce port est déjà pris,
choisissez un port libre dans la commande.

## 2. Faire l’essai réel

La référence de recette est le commit `e28324b` sur `show-experience`. Notez le commit affiché en fin de mise à jour, les appareils utilisés et le réseau. Préparez une soirée d’essai, deux téléphones sur le même Wi-Fi, la TV et quelques extraits de votre bibliothèque. Le **Mode répétition** reste disponible pour un premier passage avec des données séparées.

| Étape | Manipulation | Résultat à observer |
|---|---|---|
| 1 · Accueil | Depuis la régie, ouvrir **Écran TV**, puis scanner le QR code avec les deux téléphones. | Les deux appareils rejoignent le bon salon et leurs pseudos apparaissent sur la TV. |
| 2 · Cadre TV | Passer en plein écran et essayer **Léger**, **Standard** et **Spectaculaire**. Observer depuis la place la plus éloignée. | Cadre 16:9 centré, textes lisibles, bandeaux et options sans chevauchement ni défilement. Noter le premier niveau qui devient saccadé. |
| 3 · Son et cast | Diffuser l’onglet TV, puis cliquer sur **Activer et tester le son TV**. Lancer un extrait et régler séparément **Extrait** et **Effets** depuis la régie. | Le signal, l’extrait et les effets sortent de la TV une seule fois. Les commandes modifient le volume attendu sans faire repartir l’extrait. |
| 4 · Cartoucheur | Associer une tablette ou un téléphone au cartoucheur, recharger sa page et lancer les applaudissements ainsi qu’un son personnel pendant un extrait. Réessayer avec une seconde fenêtre TV et revenir à la régie. | L’association est conservée. L’extrait garde sa position et l’effet s’entend uniquement sur la sortie active. |
| 5 · Réponse et reconnexion | Au Blind test, répondre sur un téléphone, couper brièvement son Wi-Fi puis revenir. Faire une pause et reprendre depuis la régie. | Le même pseudo et le choix confirmé reviennent. Le chrono et le verdict concordent entre la régie, la TV et le téléphone. |
| 6 · Mises en scène | Regarder un verdict dans chacun des huit jeux. Provoquer si possible une ligne de Bingo, une élimination, une montée du Tyrolien et un podium. | La conséquence du jeu est lisible avant le récapitulatif. Noter la scène et le décalage constaté si l’image et le son semblent désynchronisés. |
| 7 · Reprise et clôture | Pendant une soirée d’essai, redémarrer Studio TV, vérifier que Music Studio est disponible, reprendre la soirée, afficher le classement et le podium, puis confirmer la clôture. | Les joueurs, résultats et classements sont récupérés avant clôture. Après clôture, aucune soirée ne peut être reprise et Music Studio redémarre ses traitements. |

Consigner chaque étape comme **réussie**, **en échec** ou **à refaire**. Pour un échec, noter le jeu, la commande, l’appareil, la sortie sonore et le résultat observé. Une photo du téléviseur ou une courte vidéo peut aider à retrouver le moment concerné.

La référence a passé [274 tests Node et 11 scénarios Chromium sur GitHub](https://github.com/tommcol/declic-party/actions/runs/48568547690). Dix contrôles ciblés ont aussi réussi en local sous Node 22, dont le redémarrage du serveur, les cycles automatiques simulés des huit jeux et le transfert Music Studio. La [matrice des 72 contrôles](docs/pilotage/RECETTE-72-CONTROLES.md) conserve ces preuves partielles. Les résultats des essais sur le matériel de soirée restent à consigner.

## 3. Revenir à la version précédente

Arrêtez Studio TV. Exécutez le bloc ci-dessous. Remplacez `CHEMIN_AFFICHE` par le chemin imprimé à l’étape 1.

```bash
(
  set -e
  shopt -s nullglob
  dossiers=(/media/*/serveur/debian/opt/applications/declic-party-design/.git)
  if [ "${#dossiers[@]}" -ne 1 ]; then
    printf 'Installations Studio TV trouvées : %s\n' "${#dossiers[@]}" >&2
    exit 1
  fi
  debian="${dossiers[0]%/opt/applications/declic-party-design/.git}"
  test -c "$debian/dev/null"
  chroot "$debian" /usr/bin/env PATH=/opt/node22/bin:/usr/bin:/bin /bin/sh -ec '
  cd /opt/applications/declic-party-design
  sauvegarde="$1"
  test -f "$sauvegarde/commit"
  test -z "$(git status --porcelain --untracked-files=no)"
  git switch --detach "$(cat "$sauvegarde/commit")"
  npm ci --omit=dev
  reprise="$(mktemp -d /opt/applications/declic-party-reprise-XXXXXXXX)"
  if [ -d "$sauvegarde/donnees" ]; then cp -a "$sauvegarde/donnees/." "$reprise/"; fi
  printf "Données de la version reprise : %s\n" "$reprise"
  exec env DECLIC_DATA_DIR="$reprise" node dev.mjs --port 3101 --rehearsal-port 3102
' sh CHEMIN_AFFICHE
)
```

Le retour arrière démarre avec une copie des données sauvegardées.
Les données de la version d’essai restent dans `.declic-local`. Une fois
l’ancienne version relancée, conservez le chemin « Données de la version
reprise » pour les prochains redémarrages de cette version.

## 4. Vérifier la copie restaurée

Avant de reprendre une vraie soirée, vérifiez dans la régie que le code de la
soirée active et l’historique correspondent à la date de la sauvegarde. Ouvrez
une soirée archivée pour contrôler le classement et le détail des manches.
Conservez la sauvegarde et le répertoire de reprise séparément.

Si vous avez continué une soirée depuis le répertoire de reprise, celui-ci
contient les nouvelles données. Sauvegardez ce répertoire avant une autre mise
à jour. La procédure de la section 1 vise le répertoire standard
`.declic-local`. Le dossier de répétition voisin, suffixé `-repetition`, est
séparé et se sauvegarde à part si vous souhaitez conserver les essais.


## 5. Résultat de la répétition de mise à jour

Essai effectué dans une copie Linux isolée sous Node 22.24.0, de `60ba426` vers `56ce8dd`. Le serveur Studio TV et le mode répétition ont démarré sur les ports 3101 et 3102. L’essai a utilisé des soirées de test créées via les routes du serveur.

| Contrôle | Résultat observé |
|---|---|
| Mise à jour avec la base existante | La soirée active et l’archive de test ont été retrouvées. La soirée du mode répétition est restée distincte. |
| Retour à la version précédente | La version précédente a retrouvé l’état d’avant mise à jour depuis une copie de la sauvegarde. |
| Conservation des fichiers | Les empreintes des fichiers de sauvegarde et des données de la version mise à jour étaient identiques avant et après le retour arrière. |

Le lancement sous le chroot de la tour, une archive issue d’une soirée réelle et la diffusion sur les appareils de la salle restent à vérifier.
