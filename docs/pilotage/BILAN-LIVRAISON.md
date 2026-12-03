# Déclic Party — bilan de livraison

## État de la version

Le logiciel et les recettes sont sur la branche [show-experience](https://github.com/tommcol/declic-party/tree/show-experience). Le [suivi des 48 exigences et des huit écarts](SUIVI-MISSION.md) donne le statut de chaque point. Le [journal des décisions](JOURNAL-DECISIONS.md) et le [point de reprise](REPRISE-MISSION.md) permettent de poursuivre les chantiers ouverts.

| Périmètre | Contrôles effectués | Validation restante |
|---|---|---|
| Lot 1 — Confiance et fiabilité | Tests des scores, des archives, des réponses et incidents. Une restauration SQLite dans un dossier distinct a retrouvé l’archive complète et la soirée active. | Extraits réels, fiabilité des métadonnées et restauration sur Batocera. |
| Lot 2 — Répétition | Neuf jeux et huit paliers avec figurants. Au palier de 300 figurants, 4 500 réponses confirmées sur 15 manches, p95 de 233 ms, délai TV maximal de 243,5 ms dans l’essai de référence. | Wi-Fi, appareils physiques et endurance lors d’une vraie soirée. |
| Lot 3 — Expérience de soirée | Les neuf jeux ont été exercés dans Chromium. Le Blind test dispose d’une recette connectée régie, smartphone et TV. Les commandes de pause, reprise, relance et annulation ont été exercées au clavier. | Parcours clavier de préparation au-delà du choix du jeu, contrôles visuels de contraste restants, lecteur d’écran et essai avec des animateurs. |
| Lot 4 — Enrichissements | Participation hors classement intégrée au Dernier survivant et au Maillon faible. Les neuf idées ont une maquette vérifiée en navigateur. | Décision du créateur pour les huit options encore au stade de prototype. |

Les conditions, mesures et limites sont consignées dans le [rapport des tests](RAPPORT-TESTS.md). Le chiffre de 300 correspond à des figurants avec connexions simulées.

## Installation et répétition

- [Mise à jour, sauvegarde et retour arrière sur Batocera](../../BATOCERA-VALIDATION.md)
- [Protocole de répétition générale](../LABORATOIRE-REPETITION.md#répétition-générale)
- [Prototype du lot 4 et options à valider](LOT-4.md)

## Capture TV obtenue

[Podium du Grand Studio et bilan de partie](captures/tv-podium-chromium.jpg), capture de la recette locale dans Chromium à 1920 × 1080 avec un joueur d’essai.
