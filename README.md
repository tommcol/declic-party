# Déclic Party — Grand Soir

<p align="center"><img src="public/grand-soir-logo.webp" alt="Logo officiel Déclic Party — Grand Soir" width="650"></p>

**Transformez votre soirée musicale en véritable émission de divertissement interactive.**

Déclic Party est un projet indépendant francophone de jeux musicaux pour les soirées entre amis, en famille ou en équipe. Un animateur pilote la partie, les joueurs participent avec leurs smartphones ou des buzzers, et un écran public partage le spectacle.

## Trois expériences complémentaires

| Animateur | Joueurs | Télévision |
| --- | --- | --- |
| Préparation, contrôle des manches, scores et révélations | Réponses, buzzers, QCM et compétition | Questions, chronomètre, résultats et podium |

**Le Grand Soir** est la direction artistique du projet : décors immersifs, éclairages, suspense, révélations et univers propres à chaque jeu.

<p align="center"><img src="public/grand-soir.webp" alt="Univers artistique Grand Soir" width="850"></p>

[Identité visuelle et écran TV d’attente](docs/IDENTITE-GRAND-SOIR.md) · [Architecture et maintenance](docs/ARCHITECTURE.md) · [Consignes de développement](AGENTS.md)

## Les huit jeux actifs

| Jeu | Principe |
| --- | --- |
| Blind test | Reconnaître le titre ou l'artiste |
| Bingo musical | Compléter sa grille en reconnaissant les chansons |
| Frise musicale | Replacer les titres dans le temps |
| La bonne pochette | Identifier la pochette correspondante |
| Dernier survivant | Rester en compétition |
| Maillon faible | Relever des défis musicaux à élimination |
| Reprises | Reconnaître les chansons à travers leurs interprétations |
| Tyrolien | Affronter les autres équipes dans un défi musical à paliers |

Les anciens modes **Une seconde** et **Cinéma musical** sont archivés et ne figurent plus dans le sélecteur. Les ressources et la compatibilité des archives restent conservées.

## Fonctionnalités et évolutions

Le socle comprend les extraits musicaux, les réponses par téléphone ou clavier, les scores, les bonus, les classements et les questions personnalisées.

Les chantiers de l'expérience Grand Soir comprennent :
- **Music Studio** : bibliothèque, playlists, fiches musicales, pochettes, affiches, vérifications et préparation des extraits.
- **Cartoucheur** : pilotage des effets sonores et visuels.
- **Karaoké participatif** : prolonger une séquence musicale en chant collectif, à l'initiative de l'animateur.
- **Spectacle TV** : animations, avatars, distinctions et cérémonies.
- **Analyse musicale** : enrichissement et préparation des fichiers locaux.

Ces chantiers ne constituent pas une garantie de disponibilité intégrale. L'objectif de 300 joueurs simultanés reste à valider par des tests de charge.

## Installation locale — Windows

[Installateur Windows et maintenance sécurisée](docs/INSTALLATION-MAINTENANCE.md) — voir également les [exécutions GitHub Actions](https://github.com/tommcol/declic-party/actions/workflows/windows-installer.yml).

Prérequis : Windows, [Node.js](https://nodejs.org/) 22.12 ou ultérieur (version LTS compatible recommandée), [Git](https://git-scm.com/) et un navigateur récent.

Ouvrir l'invite de commandes Windows (cmd), puis :

```bat
git clone -b show-experience https://github.com/tommcol/declic-party.git
cd declic-party
npm ci --omit=dev
node scripts/launcher.mjs --port 3000
```

Ouvrir http://localhost:3000/ sur le PC animateur. Pour rejoindre depuis un smartphone, connecter les appareils au même réseau local, relever l'adresse IPv4 du PC avec `ipconfig`, puis ouvrir `http://ADRESSE-IP-DU-PC:3000/`. Autoriser Node.js sur le réseau privé dans le pare-feu Windows si nécessaire. Ne pas exposer le serveur directement à Internet.

Les extraits provenant de services distants nécessitent une connexion Internet. Conserver le dossier `.declic-local/` lors des mises à jour. La procédure Windows est proposée à partir du serveur Node.js existant ; elle reste à valider sur une installation Windows réelle.

## Aperçu des univers

| Grand Soir | Plateau Tyrolien |
| --- | --- |
| ![Salon Grand Soir](public/grand-soir-salon.webp) | ![Plateau Tyrolien](public/tyrolien-plateau.webp) |
| ![Univers des jeux](public/grand-soir-univers.webp) | ![Plateau Une seconde](public/une-seconde-plateau.webp) |

Visuels artistiques présents dans le dépôt ; ils ne constituent pas des captures de tests en conditions réelles.

## Technologies et crédits open source

Merci aux auteurs et contributeurs des projets qui rendent cette application possible.

| Projet | Rôle | Licence |
| --- | --- | --- |
| [Node.js](https://nodejs.org/) | Exécution du serveur | MIT et notices tierces |
| [SQLite](https://sqlite.org/) | Stockage local | Domaine public |
| [ws](https://github.com/websockets/ws) | Communication WebSocket | MIT |
| [Three.js](https://threejs.org/) | Rendu 3D, version r170 intégrée | MIT |
| [QR Code Generator — Kazuhiko Arase](https://github.com/kazuhikoarase/qrcode-generator) | Génération de QR codes | MIT |
| [OpenQuizzDB](https://github.com/Zeuh/OpenQuizzDB) | Source de questions reconnue par le moteur | CC BY-SA 4.0 |
| [Qulture](https://www.qulture-app.com/open-data/qulture-reviewed-questions.json) | Source de questions reconnue par le moteur | CC BY 4.0 |
| [LearnClash](https://github.com/Pluxia-GmbH/learnclash-open-trivia) | Source de questions reconnue par le moteur | CC BY 4.0 |

Les crédits individuels des questions et les conditions des sources restent applicables. Les dépendances et leurs versions sont recensées dans [package-lock.json](package-lock.json). Cet inventaire est évolutif et non exhaustif. Les licences des composants tiers ne constituent pas une licence générale du projet Déclic Party.

## Droits d'auteur et contenus musicaux

Déclic Party est conçu principalement autour de courts extraits musicaux. Le projet prévoit aussi des possibilités de lecture de MP3 locaux, de chansons complètes, de versions live, de paroles synchronisées et de karaoké.

Ces possibilités techniques ne constituent pas une autorisation d'exploitation. Chaque utilisateur doit disposer des droits, licences et autorisations nécessaires pour importer, reproduire, diffuser ou exploiter les œuvres et enregistrements, paroles, pochettes, affiches et contenus audiovisuels utilisés.

La possession ou l'achat d'un MP3, comme la disponibilité d'un extrait en ligne, ne confère pas automatiquement un droit de diffusion publique. La courte durée d'un extrait ne dispense pas automatiquement du respect des droits d'auteur et droits voisins.

En France, selon l'événement et les usages, des démarches auprès de la [SACEM](https://www.sacem.fr/) et d'autres ayants droit ou organismes compétents peuvent être nécessaires. Respecter également les conditions d'utilisation des services musicaux. Déclic Party est indépendant et n'est pas affilié officiellement à Deezer.

## Développement

- `show-experience` : branche principale et unique branche de production de Déclic Party.
- [`motion-studio`](https://github.com/tommcol/declic-party/tree/motion-studio) : laboratoire d’animations autonome, distinct de la production.

La synchronisation historique de `main` vers `show-experience` est désactivée : `main` n’existe plus.

Pour vérifier l'application locale : `npm ci --omit=dev`, `npm run check` et `npm run audit:local`. Les tests navigateur sont suivis dans [GitHub Actions](https://github.com/tommcol/declic-party/actions/workflows/check.yml).

Le projet évolue progressivement, avec une attention particulière portée à la stabilité, à la synchronisation des écrans et à la qualité de l'expérience.
