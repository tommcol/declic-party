# Cartoucheur — banque Effets Kenney

Sélectionner **Effets Kenney** dans le menu des effets sonores. Les huit boutons déclenchent des fichiers OGG embarqués dans le serveur Déclic Party. Le volume d’effets et le choix de sortie PC ou TV s’appliquent à ces boutons. Les sons Grand Soir et les fichiers personnels restent accessibles dans le Cartoucheur.

Les huit fichiers viennent du pack [Interface Sounds, Kenney](https://kenney.nl/assets/interface-sounds), publié sous [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Les octets sources ont été récupérés via le [miroir CC0 Sounds](https://cc0-sounds.exi.software/download/kenney_interfacesounds/), puis les fichiers ont été atténués de 12 dB et réencodés en Ogg Vorbis pour conserver de la marge dans le mixage. Leur lecture en partie utilise la copie locale.

| Bouton | Fichier de la banque |
|---|---|
| Ouverture | `open_001.ogg` |
| Question | `question_001.ogg` |
| Confirmation | `confirmation_001.ogg` |
| Erreur | `error_001.ogg` |
| Fermeture | `close_001.ogg` |
| Corde pincée | `pluck_001.ogg` |
| Scratch | `scratch_001.ogg` |
| Récompense | `maximize_001.ogg` |

Les durées vont d’environ 0,10 à 0,49 seconde. Le test serveur contrôle le type OGG et l’envoi de la commande après association. La répétition Chromium vérifie la récupération du son par le navigateur de régie puis par le navigateur TV, et le bouton de révélation visuelle. L’écoute dans la salle et le cast physique restent à essayer.

## Jingles musicaux

Le menu **Jingles musicaux** ajoute huit accents courts en complément des huit effets d’interface. Les fichiers proviennent de [Music Jingles de Kenney](https://kenney.nl/assets/music-jingles), déclaré [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Ils ont été récupérés individuellement depuis le [miroir CC0 Sounds](https://cc0-sounds.exi.software/collection/kenney_musicjingles/), atténués pour viser une crête voisine de −16 dBFS, puis réencodés en Ogg Vorbis. Ils sont embarqués avec le serveur.

| Bouton | Fichier d’origine et fichier embarqué |
|---|---|
| Top plateau | `jingles_HIT00.ogg` |
| Accord de verdict | `jingles_HIT02.ogg` |
| Repère | `jingles_PIZZI00.ogg` |
| Progression pizzicato | `jingles_PIZZI01.ogg` |
| Accent saxophone | `jingles_SAX00.ogg` |
| Interlude saxophone | `jingles_SAX01.ogg` |
| Relance steel | `jingles_STEEL00.ogg` |
| Finale steel | `jingles_STEEL01.ogg` |

La durée des originaux va de 0,28 à 1,38 seconde. Les effets sont déclenchés par le cartoucheur et suivent la sortie audio active. L’intégration porte à 16 le nombre de fichiers Kenney embarqués. Le réglage auditif en salle reste à faire.

## Banque complète du cartoucheur

Les 100 fichiers de l’[inventaire sonore](RESSOURCES-ARTISTIQUES-WORK.md#inventaire-de-100-candidats) sont intégrés, ainsi que les deux effets historiques Scratch et Récompense. Le cartoucheur affiche huit effets prédéfinis par page au maximum. Les sons personnels restent disponibles dans chaque banque.

| Banque | Fichiers embarqués | Provenance |
|---|---:|---|
| Effets Kenney | 32 | [Interface Sounds](https://kenney.nl/assets/interface-sounds) |
| Jingles musicaux | 25 | [Music Jingles](https://kenney.nl/assets/music-jingles) |
| Impacts et cloches | 20 | [Impact Sounds](https://kenney.nl/assets/impact-sounds) |
| Cartes et placements | 15 | [Casino Audio](https://kenney.nl/assets/casino-audio) |
| Transitions et textures | 10 | [Sci-fi Sounds](https://kenney.nl/assets/sci-fi-sounds) |

Les cinq packs sont publiés sous CC0 1.0. Les copies proviennent du miroir CC0 Sounds. Les nouveaux fichiers ont été décodés, atténués au besoin vers une crête voisine de −16 dBFS, puis réencodés en Ogg Vorbis. Le tableau décrit les effets manuels du cartoucheur. Les signatures automatiques des univers restent décrites dans [Grand Soir](SON-GRAND-SOIR.md). Les ambiances de public enregistrées et l’équilibre en salle restent ouverts.

## Accents automatiques en jeu

| Univers | Accent déclenché par le jeu |
|---|---|
| Grand Studio | Cloche de plateau à la révélation |
| Studio 54 | Pose de carte à la révélation de la manche |
| Chronoscope | Déclic mécanique à la révélation |
| Vinyl Factory | Scratch au dévoilement |
| Battle Stage | Impact amorti au verdict |
| Maillon faible | Impact métallique au verdict et à l’élimination, cloche à la sécurisation |
| Dernier survivant | Impact mat au verdict, impact de bois à l’élimination |
| Tyrolien | Bois à la montée, impact amorti à la chute, métal à l’attaque et cloche au sommet |

Ces accents reprennent huit fichiers locaux déjà inventoriés. Ils sont préchargés sur la sortie active et suivent le volume d’effets. L’accent et le jingle sont programmés sur la même horloge audio. Si un fichier est indisponible au moment de la scène, le jingle joue seul. Les fichiers se chargent en arrière-plan.

## Public Grand Soir

L’enregistrement [Sound Effects – Applause after a concert](https://commons.wikimedia.org/wiki/File:Sound_Effects_-_Applause_after_a_concert.ogg) est une création d’Amada44 publiée sous [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Le fichier local `grand-soir-public.ogg` est un extrait stéréo de 3,2 secondes, filtré et fondu. Le pic mesuré après encodage est de −14,8 dBFS.

Les applaudissements accompagnent les victoires, les podiums, l’arrivée au sommet et la clôture de la soirée. La régie peut également les déclencher dans le cartoucheur. L’ambiance est moins forte pendant un extrait en cours. Un nouveau déclenchement remplace le précédent, et un changement de sortie coupe le public sur l’ancienne sortie. Si le fichier est indisponible, le bouton Applaudissements utilise la synthèse intégrée.

Les sons de roulette et les effets live de la régie passent aussi par la sortie active. Lors d’un relais, le canal d’effets de l’ancienne sortie est déconnecté, y compris pour les notes de jingle déjà programmées. Les effets suivants utilisent un nouveau canal lorsque cette sortie est réactivée.
