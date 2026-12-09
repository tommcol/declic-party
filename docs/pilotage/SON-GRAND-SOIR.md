# Grand Soir — signatures sonores

Les introductions, révélations et victoires ont une rythmique propre à chaque jeu. Le décompte réutilise un motif très court du même univers et passe par la sortie et le volume d’effets existants. L’écoute de l’extrait, le mixage et les événements de la partie utilisent les chemins habituels. Les signaux spécifiques aux attaques et aux chutes du Tyrolien sont conservés.

[Écouter l’aperçu de 40 secondes](grand-soir-jingles.ogg). Il a été rendu avec le même moteur Web Audio que le jeu. Chaque bloc présente l’introduction, un top du décompte, la révélation et la victoire.

| Début | Univers |
|---:|---|
| 0 s | Grand Studio · Blind test |
| 5 s | Studio 54 · Bingo musical |
| 10 s | Chronoscope · Frise musicale |
| 15 s | Vinyl Factory · La bonne pochette |
| 20 s | Battle Stage · Les reprises |
| 25 s | Maillon faible |
| 30 s | Dernier survivant |
| 35 s | Tyrolien |

Sons synthétisés dans le navigateur à partir de notes et de bruit généré, sans aucun échantillon tiers embarqué par ce lot. Les candidats externes restent suivis dans [l’inventaire des ressources](RESSOURCES-ARTISTIQUES-WORK.md).

## Vérifications

- Dix tests Node d’audio et de signatures ont réussi.
- Chromium a rendu les quatre signaux par univers, y compris le Ciné Palace pour les anciennes parties. Les 36 signaux sont audibles d’après leur amplitude mesurée, sous le seuil de saturation numérique. Les tops durent moins de 110 ms.
- Le test de lecture, pause, reprise et refus des fichiers WAV inutilisables a réussi. Le niveau perçu en salle et le mixage sur un téléviseur restent à vérifier.
