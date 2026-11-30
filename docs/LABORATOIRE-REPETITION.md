# Laboratoire de répétition

Démarrer le serveur Node avec `--rehearsal-port 3102`, puis choisir **Mode répétition** sur l’accueil. Sélectionner le nombre de figurants et choisir **Répéter le Blind test**. Le laboratoire accepte 3, 10, 20, 30, 50, 100, 200 ou 300 figurants avec avatars. Les trois manches de découverte jouent des mélodies intégrées. Dans l’onglet Manche, la régie lance des réponses justes, fausses et absentes, provoque une égalité de points ou reconnecte un figurant avec la même identité. Au choix du prochain jeu, les figurants peuvent également voter ou actionner le STOP lorsqu’ils sont désignés.

Les figurants ouvrent de vraies connexions au serveur de répétition. Une première implémentation dans la page animateur atteignait la limite de 255 connexions de Chromium. La régie utilise désormais une seule connexion et demande au serveur de répétition de gérer les figurants. L’API des figurants vérifie la clé animateur et la soirée de répétition active. Cette API est absente du serveur de la vraie soirée. Le serveur de répétition dispose de son propre répertoire de données temporaire.

Le modèle reprend le principe de [Quizz](https://github.com/Lawndlwd/quizz/blob/main/server/scripts/load-test.mjs), licence MIT, avec les connexions et la mesure de charge existantes de Déclic Party. Aucun code tiers incorporé. Le navigateur permet de répéter avec les vrais écrans. Pour les mesures chiffrées de charge, `node scripts/check-local-load.mjs` couvre les huit paliers et relève les confirmations, la synchronisation de la régie et de la TV, la mémoire, le CPU, les erreurs et les déconnexions. Les mesures incluent le serveur et les clients dans le même processus.

## Vérifications

- 132 tests Node.js 22.23.5 réussis sous Linux x64.
- Les tests Chromium (`node tests/browser-rehearsal.mjs`) couvrent les figurants, les réponses, une reconnexion et la séparation des données. Le scénario à 10 figurants vérifie aussi les trois manches, le vote à égalité et le STOP. Utiliser `DECLIC_REHEARSAL_TEST_PLAYERS=300` pour rejouer le scénario à 300 figurants.
- Cette répétition interactive couvre trois manches de Blind test, les votes et les roulettes. Les répétitions scénarisées des autres jeux et la mesure sur Batocera restent ouvertes.

Retour arrière. Revenir au commit précédent avec `git revert`, après avoir quitté la répétition. La vraie soirée et ses archives ne nécessitent aucune migration.
