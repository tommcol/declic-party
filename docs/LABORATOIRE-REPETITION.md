# Laboratoire de répétition

Démarrer le serveur Node avec `--rehearsal-port 3102`, puis choisir **Mode répétition** sur l’accueil. Sélectionner le nombre de figurants et choisir **Répéter le Blind test**. Le laboratoire accepte 3, 10, 20, 30, 50, 100, 200 ou 300 figurants avec avatars. Les trois manches de découverte jouent des mélodies intégrées. Dans l’onglet Manche, la régie lance des réponses justes, fausses et absentes, provoque une égalité de points ou reconnecte un figurant avec la même identité. Au choix du prochain jeu, les figurants peuvent également voter ou actionner le STOP lorsqu’ils sont désignés.

Pour un autre jeu, choisissez **Choisir un autre jeu à répéter**. Les figurants
s’inscrivent une seule fois. Choisissez ensuite le jeu, son mode et sa playlist
dans la préparation habituelle. Dans l’onglet **Manche**, la simulation utilise
les actions du jeu : choix ou saisie, buzz, case de Bingo ou placement de Frise.
Pour un buzz, la régie garde la main sur le jugement. En saisie titre et artiste,
la simulation mixte inclut des réponses partielles lorsque le groupe est assez
grand.

Quand un vote d’élimination du Maillon faible ou un vote d’attaque du Tyrolien
s’ouvre, **Faire voter les figurants** envoie un bulletin pour chaque figurant
connecté et autorisé. Le serveur dépouille avec les règles habituelles.

Les figurants ouvrent de vraies connexions au serveur de répétition. Une première implémentation dans la page animateur atteignait la limite de 255 connexions de Chromium. La régie utilise désormais une seule connexion et demande au serveur de répétition de gérer les figurants. L’API des figurants vérifie la clé animateur et la soirée de répétition active. Cette API est absente du serveur de la vraie soirée. Le serveur de répétition dispose de son propre répertoire de données persistant, à côté de celui de la vraie soirée (suffixe `-repetition`).

Le modèle reprend le principe de [Quizz](https://github.com/Lawndlwd/quizz/blob/main/server/scripts/load-test.mjs), licence MIT, avec les connexions et la mesure de charge existantes de Déclic Party. Aucun code tiers incorporé. Le navigateur permet de répéter avec les vrais écrans. Pour les mesures chiffrées de charge, `node scripts/check-local-load.mjs` couvre les huit paliers et relève les confirmations, la synchronisation de la régie et de la TV, la mémoire, le CPU, les erreurs et les déconnexions. Les mesures incluent le serveur et les clients dans le même processus.

## Vérifications

- Après redémarrage du serveur, « Reprendre la soirée active » reconnecte les figurants avec leur identité et leurs réponses déjà enregistrées.

- Les tests Node couvrent une manche et l’arrêt volontaire pour chacun des neuf jeux, avec une réponse juste, une fausse et une absence.
- Les tests Chromium (`node tests/browser-rehearsal.mjs`) couvrent les figurants, les réponses, une reconnexion et la séparation des données. Le scénario à 10 figurants vérifie aussi les trois manches, le vote à égalité et le STOP. Utiliser `DECLIC_REHEARSAL_TEST_PLAYERS=300` pour rejouer le scénario à 300 figurants.
- La recette complète de chaque scénario reste ouverte, notamment les pannes audio sur extraits réels. Les commandes de pause, reprise et arrêt de la régie restent accessibles en répétition.

## Répétition générale

1. Ouvrir la régie et la TV. Ajouter au moins deux volontaires sur téléphone à côté des figurants.
2. Pour chaque jeu, jouer une manche mixte, une manche d’égalité et une manche jusqu’au verdict. Vérifier le résultat et le podium sur les trois interfaces.
3. Pendant une manche, couper la connexion d’un téléphone, le reconnecter et confirmer que sa réponse ou son absence est conservée. Essayer une pause puis une reprise.
4. Essayer un extrait indisponible, puis passer le titre ou arrêter le jeu. Vérifier l’absence de points pour la manche annulée.
5. Clôturer, ouvrir l’archive et exporter le bilan. Consigner les problèmes de lisibilité, d’audio, de fluidité et de compréhension avant la soirée réelle.

Retour arrière. Revenir au commit précédent avec `git revert`, après avoir quitté la répétition. La vraie soirée et ses archives ne nécessitent aucune migration.
