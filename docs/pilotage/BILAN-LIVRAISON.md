# Déclic Party — bilan de livraison

## Grand Soir — état au 9 décembre 2026

Référence logicielle `2b5166a` sur [show-experience](https://github.com/tommcol/declic-party/tree/show-experience). Les essais ci-dessous sont réalisés sur serveur local et dans Chromium. La validation en salle et l’acceptation artistique restent ouvertes.

La suite Node complète a réussi sur cette révision. **271 tests réussis, aucun échec ni test ignoré**, en 88,2 secondes dans l’environnement local de recette.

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
| Moteur graphique | WebGL et secours Canvas 2D, mouvement réduit, reprise du prototype 3D alpin après perte de contexte | Fluidité et consommation GPU sur appareils réels. Intégration Three.js dans la TV de partie encore ouverte. |
| Identité sonore | [Aperçu des signatures des huit jeux](SON-GRAND-SOIR.md), [huit effets Kenney et licence CC0](CARTOUCHEUR-BANQUE-KENNEY.md), [inventaire des candidats](RESSOURCES-ARTISTIQUES-WORK.md) | Compléter la banque finale et équilibrer les volumes à l’écoute. |
| Cartoucheur et audio TV | [Transfert entre deux TV puis régie, sons personnels et annulation au changement de sortie](CARTOUCHEUR-LIAISON.md) | Cast et sortie physique, niveaux perçus, contrôle avec une tablette hors du profil navigateur de régie. |

La [matrice des 72 contrôles](RECETTE-72-CONTROLES.md) conserve les preuves partielles et les conditions de chaque essai. Les résultats locaux et les captures n’attestent pas le débit du Wi-Fi en salle ou la capacité de l’installation Batocera.

### Répétition physique à consigner

| Situation | Résultat attendu |
|---|---|
| Régie, TV et deux téléphones sur le réseau de la salle | Les deux appareils rejoignent par le QR code. Une reconnexion en manche retrouve le choix et la même échéance. |
| Activation du son dans l’onglet TV puis diffusion de cet onglet | Le test sonore, un extrait et un jingle sortent du téléviseur. Une seule sortie est audible. |
| Deux TV ouvertes, transfert du son puis retour PC | L’extrait reprend à la position courante et un seul écran joue le jingle du cartoucheur. |
| Cartoucheur sur tablette après rechargement | L’association est conservée. La révélation visuelle apparaît sur l’écran et un son personnel valide se joue. |
| TV en niveaux Léger, Standard et Spectaculaire | Le cadre 16:9 reste entier et sans défilement. Les compteurs, réponses et résultats se lisent depuis les places les plus éloignées. |

Pour la procédure, voir [mise à jour, sauvegarde et retour arrière](../../BATOCERA-VALIDATION.md) et [répétition générale](../LABORATOIRE-REPETITION.md#répétition-générale).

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
