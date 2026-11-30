# Vérification et niveau des extraits musicaux

Lors de la préparation, Déclic Party télécharge et décode les extraits distants avec le moteur audio du navigateur. Un fichier illisible ou sans signal audible est écarté. Lorsque le jeu dispose de titres de réserve, un remplacement valide est utilisé à la place. Le nom des extraits indisponibles et la cause du refus restent visibles dans la régie.

Le lecteur rapproche le volume des extraits distants avec un gain borné et utilise leur crête pour limiter les risques de saturation. Le réglage manuel de volume reste actif. Un début très calme est signalé pendant une manche, et le morceau débute à son point d’origine. Les notes intégrées et les fichiers ajoutés manuellement gardent leur niveau. Les liens et métadonnées du catalogue restent disponibles tels quels.

## Références

- [Liszt’n Up!](https://github.com/jacbz/lisztnup/blob/e389887/src/lib/services/audioProcessing.ts), Apache 2.0. L’implémentation de référence sépare le silence initial du niveau de lecture et utilise un calcul LUFS avec un rendu audio supplémentaire. Déclic Party applique une mesure RMS et une borne de crête sur le fichier déjà décodé. L’introduction est conservée et aucun code n’a été copié.
- [Intro Quiz](https://github.com/colfin22/intro-quiz/blob/e451a0e/tests/test_quality.py), MIT. Les tests isolent les anomalies de métadonnées vérifiables, notamment parmi les titres proches. Cette piste reste ouverte pour l’audit de catalogue.
- [Crashtune](https://github.com/Grimbrok/crashtune/tree/9a09112), PolyForm Noncommercial. Les actions de recherche vérifient la présence d’un aperçu. Le contrôle de Déclic Party vérifie aussi que les octets sont décodables.

134 tests réussis sous Node.js 22.23.5. Chromium décode des fichiers WAV générés pour le test et vérifie le niveau, le délai avant le premier son, la durée et le rejet des fichiers illisibles ou silencieux. La campagne sur les extraits réels, la correction systématique titre/artiste et la mesure d’écoute sur Batocera restent à faire.

Retour arrière. Utiliser `git revert` sur ce lot. Les fichiers musicaux et les métadonnées ne sont pas modifiés.
