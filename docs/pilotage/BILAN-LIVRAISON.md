# Déclic Party — bilan de livraison

## Grand Soir — version de recette du 10 décembre 2026

Référence logicielle `e28324b` sur [show-experience](https://github.com/tommcol/declic-party/tree/show-experience). [GitHub Actions](https://github.com/tommcol/declic-party/actions/runs/48568547690) a confirmé **274 tests Node et 11 scénarios Chromium réussis**. Les huit verdicts TV et le bloc sonore sont intégrés. L’écoute, la lisibilité et la fluidité sur le matériel de soirée restent à valider.

### Accès aux livrables

| Pour consulter | Ouvrir |
|---|---|
| Application et historique de publication | [Branche show-experience](https://github.com/tommcol/declic-party/tree/show-experience) · [Commits](https://github.com/tommcol/declic-party/commits/show-experience/) |
| Captures TV, entrées, verdicts et cérémonies | [Inventaire des mises en scène et captures](TV-VERDICTS-GRAND-SOIR.md) · [Cérémonies](TV-CEREMONIES-GRAND-SOIR.md) |
| Animation des huit verdicts | Film « Déclic Party – Les huit verdicts TV » remis avec le projet. Captures Chromium, 33 secondes, données de test, sans piste sonore. |
| Régie et smartphone | [Régie](REGIE-CONDUITE-GRAND-SOIR.md) · [Parcours smartphone](SMARTPHONE-GRAND-SOIR.md) |
| Son et licences | [Aperçu des signatures](SON-GRAND-SOIR.md) · [Banque et licences](CARTOUCHEUR-BANQUE-KENNEY.md) |
| Résultats des tests et campagnes de charge | [Rapport](RAPPORT-TESTS.md) · [Matrice des 72 contrôles](RECETTE-72-CONTROLES.md) · mesures par jeu ci-dessous |
| Music Studio | [Analyse, import et export](MUSIC-STUDIO-BILAN.md) |
| Mise à jour, sauvegarde, retour arrière | [Procédure et résultats du retour arrière isolé](../../BATOCERA-VALIDATION.md) |

### Conditions de clôture

| Point | État vérifié | Reste à établir |
|---|---|---|
| Mise en scène TV | Huit verdicts intégrés. Ouvertures, verdicts, podiums, mouvement réduit et secours graphique exercés en navigateur. | Lisibilité de salle, fluidité des trois qualités sur le téléviseur et validation artistique des séquences. Le prototype Three.js du Tyrolien et l’affichage du jeu en production sont deux parcours distincts. |
| Mixage et cartoucheur | Les fichiers locaux ont été décodés. Les effets et la position de l’extrait ont été exercés lors d’un relais entre fenêtres TV. | Écoute avec extraits réels, synchronisation perçue et cast matériel. |
| Fonctionnement de soirée | Les tests locaux couvrent la reconnexion, les cycles automatiques et le retour arrière. Les campagnes de charge ont exercé les huit jeux séparément à 300 joueurs simulés. | Wi-Fi et serveur réels, appareils Android et iPhone, tablette du cartoucheur et soirée avec la bibliothèque de l’utilisateur. |
| Recette des 72 contrôles | 72 contrôles disposent de preuves partielles documentées. | Consigner les résultats physiques avant la validation finale. |

### Les huit jeux

Le délai indiqué est le 95e centile des confirmations de réponse. Les campagnes ont été exécutées séparément à 300 joueurs simulés, sur des révisions différentes. Les rapports précisent les réglages, les limites et les mesures de mémoire et de trafic.

| Jeu | Manches | Confirmations | Confirmation p95 | Rapport |
|---|---:|---:|---:|---|
| Blind test | 21 | 6 300 | 249,3 ms | [Grand Studio](CHARGE-300-GRAND-SOIR.md) |
| Bingo musical | 40 | 12 000 | 286,1 ms | [Bingo](CHARGE-300-BINGO-COMPACT.md) |
| Frise musicale | 10 + 10 | 3 000 + 3 000 | 339,7 ms collective · 375,9 ms individuelle | [Frise](CHARGE-300-FRISE.md) |
| La bonne pochette | 10 | 3 000 | 466,7 ms | [Pochettes et Reprises](CHARGE-300-POCHETTES-REPRISES.md) |
| Les reprises | 10 | 3 000 | 397,8 ms | [Pochettes et Reprises](CHARGE-300-POCHETTES-REPRISES.md) |
| Maillon faible | 7 | 2 100 | 381 ms | [Maillon faible](CHARGE-300-MAILLON-FAIBLE.md) |
| Dernier survivant | 10 | 3 000 | 296,7 ms | [Dernier survivant](CHARGE-300-DERNIER-SURVIVANT.md) |
| Tyrolien | 7 + 4 | 2 100 + 1 200 | 406,5 ms chute · 447,2 ms attaque | [Tyrolien](CHARGE-300-TYROLIEN.md) |

Les essais de vote mesurent aussi la rafale complète, de l’envoi à la réception des confirmations et du compteur régie/TV. Maillon faible atteint 2,58 s pour 300 votes. Le Tyrolien atteint 619 ms pour les 100 votants de l’équipe bénéficiaire.

### Écrans, animations et son

| Périmètre | Preuves disponibles | Validation restante |
|---|---|---|
| TV 16:9 | [Huit manches](captures/tv-manches-huit-jeux.webp), [Grand Studio du décompte au podium](captures/tv-grand-studio-phases.webp), [verdicts](TV-VERDICTS-GRAND-SOIR.md) et [cérémonies](TV-CEREMONIES-GRAND-SOIR.md) | Lisibilité à distance, fluidité sur TV et validation artistique des mises en scène. |
| Régie et smartphones | [Régie de conduite](REGIE-CONDUITE-GRAND-SOIR.md) et [huit parcours smartphone](SMARTPHONE-GRAND-SOIR.md) | Lisibilité avec un animateur en situation, Android et iPhone physiques. |
| Moteur graphique | WebGL et secours Canvas 2D, mouvement réduit, reprise du prototype 3D alpin après perte de contexte | Fluidité et consommation GPU sur appareils réels. [Tyrolien en 2,5D sur les trois qualités TV](TYROLIEN-3D-INTEGRATION.md). |
| Identité sonore | [Aperçu des signatures des huit jeux](SON-GRAND-SOIR.md), [inventaire et licences des 102 sons locaux du cartoucheur et du public](CARTOUCHEUR-BANQUE-KENNEY.md) | Équilibre des volumes et synchronisation à l’écoute sur la TV. |
| Cartoucheur et audio TV | [Transfert entre deux TV puis régie, sons personnels et annulation au changement de sortie](CARTOUCHEUR-LIAISON.md) | Cast et sortie physique, niveaux perçus, contrôle avec une tablette hors du profil navigateur de régie. |

La [matrice des 72 contrôles](RECETTE-72-CONTROLES.md) conserve les preuves partielles et les conditions de chaque essai. Les résultats locaux et les captures n’attestent pas le débit du Wi-Fi en salle ou la capacité de l’installation Batocera.

### Recette physique

La [fiche d’essai](../../BATOCERA-VALIDATION.md#2-faire-lessai-réel) réunit les contrôles d’accueil, de TV, de son, de cartoucheur, de reconnexion et d’archivage. Le même document décrit la sauvegarde, la mise à jour et le retour arrière de Studio TV.

## Bilan des premiers lots
## État de la version

Le logiciel et les recettes sont sur la branche [show-experience](https://github.com/tommcol/declic-party/tree/show-experience). Le [suivi des 48 exigences et des huit écarts](SUIVI-MISSION.md) donne le statut de chaque point. Le [journal des décisions](JOURNAL-DECISIONS.md) et le [point de reprise](REPRISE-MISSION.md) permettent de poursuivre les chantiers ouverts.

| Périmètre | Contrôles effectués | Validation restante |
|---|---|---|
| Lot 1 — Confiance et fiabilité | Tests des scores, des archives, des réponses et incidents. Une restauration SQLite dans un dossier distinct a retrouvé l’archive complète et la soirée active. | Extraits réels, fiabilité des métadonnées et restauration sur Batocera. |
| Lot 2 — Répétition | Neuf jeux et huit paliers avec figurants. Au palier de 300 figurants, 4 500 réponses confirmées sur 15 manches, p95 de 233 ms, délai TV maximal de 243,5 ms dans l’essai de référence. | Wi-Fi, appareils physiques et endurance lors d’une vraie soirée. |
| Lot 3 — Expérience de soirée | Les neuf jeux ont été exercés dans Chromium. Le Blind test dispose d’une recette connectée régie, smartphone et TV. Les commandes de pause, reprise, relance et annulation ont été exercées au clavier. | Validation finale du lancement au clavier, contrôles visuels de contraste restants, lecteur d’écran et essai avec des animateurs. |
| Lot 4 — Enrichissements | Participation hors classement intégrée au Dernier survivant et au Maillon faible. Les neuf idées ont une maquette vérifiée en navigateur. | Décision du créateur pour les huit options encore au stade de prototype. |

Les conditions, mesures et limites sont consignées dans le [rapport des tests](RAPPORT-TESTS.md). Le chiffre de 300 correspond à des figurants avec connexions simulées.

## Installation et répétition

- [Mise à jour, sauvegarde et retour arrière sur Batocera](../../BATOCERA-VALIDATION.md)
- [Protocole de répétition générale](../LABORATOIRE-REPETITION.md#répétition-générale)
- [Prototype du lot 4 et options à valider](LOT-4.md)

## Capture TV obtenue

[Podium du Grand Studio et bilan de partie](captures/tv-podium-chromium.jpg), capture de la recette locale dans Chromium à 1920 × 1080 avec un joueur d’essai.
