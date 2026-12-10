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

## Livraison du bloc sonore — 10 décembre 2026

Les huit jeux ont des signatures automatiques d’entrée, de décompte, de révélation et de victoire. Les accents propres aux mécaniques, les 102 fichiers locaux du cartoucheur, l’enregistrement du public et leurs licences sont détaillés dans [l’inventaire sonore](CARTOUCHEUR-BANQUE-KENNEY.md). FFmpeg a décodé les 103 fichiers OGG embarqués. Le pic le plus élevé mesuré sur un fichier isolé est de −11,5 dBFS.

La régie règle le volume de l’extrait et des effets sur la sortie TV active. Les réglages suivent le son lors d’un relais entre fenêtres TV. Le réglage Ambiance reste celui du fond musical de salon de la régie. Le cartoucheur passe par la sortie active, y compris pour les sons personnels. L’ancienne sortie coupe ses effets au relais. Un fichier personnel illisible signale une erreur et l’extrait continue.

## Écoute de validation sur le matériel de soirée

1. Depuis la régie, ouvrir **Écran TV**. Diffuser l’onglet TV dans Chrome, puis activer le son dans la fenêtre TV et écouter le signal de test.
2. Lancer un extrait et régler séparément **Extrait** et **Effets** dans la régie. Depuis la position des invités, vérifier que les deux commandes agissent sur la télévision et que l’extrait reste confortable à l’écoute.
3. Déclencher un son personnel, les applaudissements et une révélation. Vérifier la lisibilité de l’extrait et le raccord entre le son et l’animation. Terminer un jeu pour écouter la victoire et le public.
4. Si deux fenêtres TV sont ouvertes, transférer puis rendre le son à la régie pendant un extrait. Vérifier que la chanson continue à sa position et que les effets sortent une seule fois.
5. Pour chaque anomalie, relever le jeu, la commande, la sortie entendue et le commit testé. Suivre la [procédure Studio TV](../../BATOCERA-VALIDATION.md) pour la mise à jour et le retour arrière.
