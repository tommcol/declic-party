# Régie et statistiques à l’antenne

L’assistant local ajoute les records de rapidité, l’arrivée d’une égalité en tête et les séries aux seuils de trois, cinq et dix bonnes réponses. Un record nécessite une manche de référence et une baisse mesurable du temps. L’égalité est annoncée lorsqu’elle succède à une première place seule. Une réponse partielle conserve son libellé et sa réaction visuelle. Une partie interrompue ne déclenche plus la réaction de victoire.

Le bilan affiche les premiers ex æquo ensemble et n’attribue pas un vainqueur individuel dans les jeux au classement distinct. La régie ajoute les résultats par artiste, genre et décennie lorsqu’elle dispose de deux manches et de six possibilités de réponse. Ces chiffres restent à la régie. À la TV, la distribution utilise des barres animées avec effectifs et libellés. La réalisation manuelle et automatique utilise les mêmes chiffres. Une distribution n’est diffusable qu’après la révélation.

[Apache ECharts](https://github.com/apache/echarts) (Apache 2.0) est une référence pour les barres et la progression des valeurs. Quatre barres fixes ne justifient pas un nouveau moteur graphique. L’animation utilise CSS, conserve les effectifs lisibles et respecte la préférence de mouvement réduit.

## Vérifications

136 tests Node.js 22.23.5, dont records, égalité, série, réponse partielle et interruption. Chromium vérifie le rendu des barres et le plateau fixe 16:9 aux résolutions 1280 × 1024, 1920 × 1080 et 3840 × 2160. Ces essais emploient des écrans simulés.

Retour arrière. Utiliser `git revert` sur le commit du lot. Aucune migration.

## Repères en soirée — 29 décembre 2026

À l’accueil, le bouton doré reprend la soirée récupérable. Sur le plateau d’attente téléphone, le dernier inscrit apparaît avec son avatar et le nombre d’inscrits. Le QR et le décor restent en place.

En régie, la jauge compte les participants encore en compétition ayant tenté une réponse. En Blind test QCM, la commande de révélation passe en or quand tous ont répondu pendant la fenêtre de jeu, hors seconde chance. Sur le téléphone, la confirmation du choix reste distincte du verdict, affiché à la révélation. Les points restent ceux du serveur.

## Conduite Grand Soir — 29 décembre 2026

La création ouvre le salon. Écran TV ouvre une sortie publique et Cartoucheur ouvre immédiatement une fenêtre puis demande son appairage. Fermer le dialogue de la tablette laisse le cartoucheur ouvert. La dernière touche sollicitée a un contour doré.

Le choix du jeu inclut les règles et le format. La musique précède la vérification des participants. En mode manuel, le croisement historique combine les catégories par intersection. Mélanger utilise leur union sans doublons. Sélectionner une carte ne lance pas de vérification audio. Le glisser-déposer manuel des prénoms visibles et le formulaire de déplacement utilisent la même commande serveur.

À l’étape Départ, « ＋ Programme » conserve sur ce navigateur les réglages du jeu et les identifiants de playlists. Programme permet de réordonner, retirer ou préparer une entrée. Les effectifs restent ceux du salon courant. Le chargement ne démarre pas la manche. Les sélections importées doivent être enregistrées comme playlists. La clôture ne crée pas d’archive permanente des joueurs.

En régie manuelle, A utilise la vue publique /tv?monitor=1, sans prise de contrôle audio. Le compteur local exclut le moniteur. C libère cette vue et privilégie les scores. Le mode animateur-joueur et la conduite automatique conservent leurs protections. Sur matériel limité, C évite le coût d’une deuxième scène TV.

## Explication des règles avant le départ

Une fois le jeu préparé, la TV et les téléphones présentent les trois consignes. Si le choix des équipes ou le rassemblement est ouvert, « Afficher les règles » le ferme sans lancer la manche. Les joueurs peuvent ouvrir le détail sur leur téléphone.

La régie peut lire la démonstration (trois étapes de six secondes), la mettre en pause, reprendre au début de l’étape, naviguer entre les étapes ou revenir à la vue d’ensemble. La ligne « Au micro » reprend la consigne en cours. Les animations et les sons respectent les réglages existants.

Le serveur conserve l’étape et son heure de départ dans la partie en attente. Chaque écran les relit après une reconnexion. La fin de la démonstration revient au récapitulatif sans envoyer de commande de jeu. Le départ reste manuel, y compris en conduite automatique. En USB, la régie transmet le même état à la TV locale.

## Conduite des manches et Reprises — 29 décembre 2026

Sur téléphone, après la dernière réponse des participants encore en lice, la régie propose « Révéler la réponse », y compris en conduite automatique. Le décompte et les contrôles du serveur restent actifs. Un nouveau choix de jeu repart en individuel sur téléphone. Le programme conserve le format enregistré et la composition des équipes reste disponible pour un prochain jeu collectif.

Dans le Tyrolien, quatre premières places consécutives sans égalité déclenchent une attaque si les attaques sont activées. Quand tous répondent juste, le temps moyen départage la première place et personne ne monte au titre de la dernière place. Avec deux équipes en lice, la cible est automatique. À partir de trois, les membres de l’équipe bénéficiaire votent pendant dix secondes.

Pour les Reprises, choisir le sens puis passer au départ. Les duos identifiés par le catalogue ou confirmés dans Music Studio nécessitent deux extraits distincts disponibles. La régie propose Original, Reprise et Arrêter l’écoute à la révélation. Une réécoute suspend l’enchaînement automatique pour ce verdict. Passer manuellement à la suite. Les références audio de comparaison restent dans la sauvegarde du navigateur animateur.

## Mode de participation — 30 décembre 2026

La régie indique le mode actif pendant le jeu. En individuel, la liste des participants remplace tout ancien onglet Équipes. La composition et les résultats des équipes restent conservés pour une utilisation ultérieure en mode équipes. Ils ne déterminent ni le mode ni les scores individuels. Le Tyrolien adapte les consignes, les réactions et le classement au mode choisi.
