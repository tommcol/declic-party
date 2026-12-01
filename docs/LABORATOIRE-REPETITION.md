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

## Validation sur l’installation Batocera

Utiliser le port de répétition et la procédure de [mise à jour et sauvegarde](../BATOCERA-VALIDATION.md). Relever la révision Git, la version de Node, les modèles d’appareils et le réseau utilisé. Ouvrir la régie sur PC, la TV, un Android et un iPhone sur le Wi-Fi de la soirée. Si une tablette est prévue, l’inclure à l’essai.

| Essai | À relever | Critère |
|---|---|---|
| Inscription et démarrage | Nombre de joueurs, appareil, durée d’inscription, extrait préparé, décompte vu sur les trois écrans | Même manche et même fenêtre de réponse sur la régie, la TV et les téléphones. |
| Rafale et reconnexion | Réponses acceptées et refusées, doublons, réponses au verdict. Couper le Wi-Fi d’un téléphone avant puis après sa réponse et recharger cette page. | Chaque réponse confirmée apparaît une fois au verdict. L’identité et le score sont conservés à la reconnexion. |
| Charge et durée | Relever régie, TV, p50/p95/p99, erreurs et mémoire aux paliers 3, 10, 20, 30, 50, 100, 200 et 300. Noter le nombre de figurants et d’appareils réels à chaque palier. | Au palier cible, p95 de confirmation sous 500 ms et délai TV sous 1 s. Rejouer les rafales pendant une durée représentative de la soirée. |
| Extraits réels | Chronométrer la préparation des extraits de chaque jeu. Lorsque les appareils utilisent un réseau local dédié, couper uniquement l’accès Internet du serveur pendant la préparation d’un extrait non chargé. | Régie et joueurs restent connectés. La régie signale l’indisponibilité et le chrono ne démarre qu’une fois l’extrait prêt. Après retour d’Internet, vérifier la relance ou le passage et l’absence de faux score. |
| Archivage et retour | Terminer puis exporter la répétition. Redémarrer le service. Restaurer une copie de sauvegarde sur une installation de test. | Les résultats de la répétition sont retrouvés et la vraie soirée reste intacte. |

La commande `node scripts/check-local-load.mjs` exécutée sur Batocera mesure le serveur avec des clients locaux simulés. Pour la validation Wi-Fi, noter séparément les mesures des appareils physiques. Consigner, pour chaque jeu et chaque phase, le résultat, les délais disponibles et les problèmes observés dans le [rapport de tests](pilotage/RAPPORT-TESTS.md).

Retour arrière. Revenir au commit précédent avec `git revert`, après avoir quitté la répétition. La vraie soirée et ses archives ne nécessitent aucune migration.
