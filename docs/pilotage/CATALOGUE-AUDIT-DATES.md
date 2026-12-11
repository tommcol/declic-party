# Audit des 21 références sans année

Relevé Deezer du 11 décembre 2026. Pour 19 références, une piste correspondante a été trouvée et le serveur a renvoyé 4 096 octets au format MP3 (HTTP 206). Les 19 fichiers ont ensuite été téléchargés et décodés entièrement avec FFmpeg, sans erreur ni silence intégral. Les durées mesurées vont de 29,98 à 30,01 secondes. Le décodage dans la régie et la disponibilité future restent à vérifier. [Tests du catalogue et compilation](https://github.com/tommcol/declic-party/actions/runs/48746531459).

| Artiste | Titre | Année | Source |
|---|---|---:|---|
| Adèle Castillon | Été avec toi | 2026 | [Parution](https://music.apple.com/us/song/6771462936) |
| Alison Krauss | Baby Mine | 1996 | [Parution](https://music.apple.com/us/song/1440790947) |
| Eva | Sur la piste | 2026 | [Parution](https://www.ultratop.be/fr/song/286444/Eva-%5BFR%5D-Sur-la-piste) |
| Gims | Horizon | 2022 | [Parution](https://music.apple.com/us/song/1654987005) |
| Guy2Bezbar | Coco | 2024 | [Parution](https://music.apple.com/fr/song/1783140573) |
| J.J. Lionel | La Danse des petits chats | 1981 | [Parution](https://www.encyclopedisque.fr/artiste/2337.html) |
| Josman | Intro | 2022 | [Parution](https://music.apple.com/us/song/1611396823) |
| L2B | Pélican | 2025 | [Parution](https://music.apple.com/us/song/1818532335) |
| La Fève | MAUVAIS PAYEUR | 2021 | [Parution](https://www.qobuz.com/fr-fr/album/mauvais-payeur-la-feve/lwxkzq61spzrb) |
| Lacrim | A.W.A | 2014 | [Parution](https://www.youtube.com/watch?v=tOwuXkPIl-s) |
| Léa | Plus fort | 2022 | [Parution](https://music.apple.com/us/artist/l%C3%A9a/1675023315) |
| Linh | Autour de toi | 2022 | [Parution](https://music.apple.com/us/album/autour-de-toi-single/1624472255) |
| Mauvais djo | Pilé | 2025 | [Parution](https://music.apple.com/us/artist/mauvais-djo/1590123413) |
| Michel Delpech | Un jour tu verras | 1974 | [Parution](https://www.ultratop.be/fr/song/817af/Michel-Delpech-Un-jour-tu-verras) |
| Michel Jonasz | La Maison de retraite | 2019 | [Parution](https://open.spotify.com/intl-fr/track/6KUwHRJw9COsd5714IkSec) |
| Oria | Soirée mondaine | 2025 | [Parution](https://www.chartoo.fr/apple-music/album/1852526122-soir%C3%A9e-mondaine-single) |
| Santa | Dis-moi oui | 2025 | [Parution](https://www.qobuz.com/fr-fr/album/dis-moi-oui-santa/hytrvs4vufnhb) |
| Santa | La Différence | 2024 | [Parution](https://www.ultratop.be/fr/song/2576bf/Santa-La-difference) |
| Tayc | Réanymé | 2026 | [Parution](https://www.youtube.com/watch?v=jmR-sytFeNg) |
| Upsilone | Everytime We Touch | 2024 | [Parution](https://music.apple.com/us/artist/upsilone/887145374) |

- **Les Yeux de la mama.** Je n’ai pas confirmé le crédit Marc Lavoine. La version commercialisée trouvée est celle de Kendji Girac. L’entrée reste intacte pour vérification éditoriale. [Crédits TF1](https://www.tf1info.fr/culture/revivez-programmes-tv-the-voice-2020-abi-remporte-l-edition-2020-antoine-gustine-tom-tf1-2156467.html)
- **La Danse des petits chats.** Le 45 tours date de 1981. La recherche Deezer effectuée n’a pas donné de piste correspondante.
- **Coco et La Différence.** Un contrôle ciblé a confirmé l’extrait du titre crédité à Guy2Bezbar avec Tayc et celui de l’album 2024 de Santa. Le résultat initial pour Santa était la version single de 2025.
- **Baby Mine.** La date de 1996 correspond à l’enregistrement d’Alison Krauss, distinct de la version de Betty Noyes. La [piste Deezer 92873434](https://www.deezer.com/track/92873434) vient de la compilation *A Hundred Miles Or More: A Collection* et porte le code d’enregistrement `USWD10629264`. [MusicBrainz](https://musicbrainz.org/artist/6b064ead-91a4-4ac8-8076-b1febe4f4aac/recordings) rattache ce code au même enregistrement sur cette compilation et sur *The Best of Country Sing the Best of Disney*. La [fiche Apple Music](https://music.apple.com/us/song/1440790947) date cette dernière parution de 1996. Le rapprochement porte sur l’enregistrement, pas sur l’identité des fichiers audio.

## Vérification avec la recherche de Déclic Party

Le moteur `libraryPreviewMatch` de `show-experience` a été exécuté avec les réponses réelles de Deezer pour les 21 fiches d’origine, sans ajout d’identifiant fournisseur. Il a retrouvé **18 extraits sur 21**. Il a choisi la version album 2024 de « La Différence » et la version de compilation de « Baby Mine » déjà contrôlée.

« Coco » est le seul extrait disponible dans l’échantillon que la recherche automatique rate. Deezer renvoie « Coco (feat. Tayc) » et la fiche contient « Coco ». La comparaison exige le même titre complet. Un rapprochement limité au suffixe de crédit invité, avec contrôle du crédit de l’artiste principal, permettrait de récupérer cette fiche. Les indications de version comme live, remix ou version single doivent rester distinctes. Les deux autres résultats vides concernent J.J. Lionel et la fiche au crédit Marc Lavoine.

Après correction, le moteur a retrouvé « Coco (feat. Tayc) » dans une recherche réelle (piste Deezer 2883024962) et a conservé la version album 2024 de « La Différence » (2754899861). Le test local vérifie que le titre exact reste prioritaire et exclut une version live, remix, single ou un autre artiste pour une recherche du titre simple.
