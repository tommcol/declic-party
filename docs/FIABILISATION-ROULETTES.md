# Roulettes de Déclic Party

Comparaison du 30 novembre 2026. `show-experience` part du commit `7d804b9`, avec 69 commits d’avance sur `main` (`1d88691`), sans retard. Le correctif est destiné à la branche utilisée pour Le Grand Soir.

## Décisions

- La roulette participative commence sur un secteur aléatoire. Le serveur calcule le secteur sous la flèche à la réception du STOP autorisé. Ce secteur reste le gagnant et la roue termine son freinage au milieu de celui-ci. En mode automatique, le serveur choisit une fois le résultat. Un départage par vote n’inclut que les choix en tête.
- La régie, la TV et les téléphones suivent la même trajectoire, calculée à partir des heures du serveur. Le résultat reste enregistré pendant la révélation et un écran reconnecté retrouve le même secteur. La régie joue un son court au passage des secteurs, à une cadence plafonnée pour les grandes listes.
- Les roues courtes affichent les libellés dans les secteurs. Pour une longue liste ou un titre complexe, la roue conserve tous les secteurs et affiche le libellé sous la flèche. Après un tirage de catégorie, le second tirage utilise les playlists enregistrées pour cette catégorie.
- Un second STOP, un STOP en retard du joueur ou un message portant l’identifiant d’un ancien tirage ne peut pas remplacer le résultat. Le serveur garde son arrêt automatique à l’échéance ou en cas de déconnexion du joueur désigné. Le temps du réseau peut légèrement décaler l’instant perçu par le joueur, en particulier lorsque les secteurs sont très nombreux.

## Références

- [Spin Wheel](https://github.com/CrazyTim/spin-wheel/tree/819c1c1), licence MIT. Le code de `spinToItem` cible le centre du secteur. Les tests couvrent le pointeur décalé, le sens de rotation et le changement de secteur. Le principe est repris avec la roue CSS et les horloges de Déclic Party. Aucun fichier source ni visuel tiers incorporé.
- [Winwheel.js](https://github.com/evshiron/winwheel.js), licence MIT. L’exemple de freinage dépend d’un moteur d’animation externe et pilote le résultat côté navigateur. Cette intégration a été écartée pour conserver le moteur commun et le fonctionnement local.

## Vérifications

- `npm test` sous Node.js 24, avec un test de 12 000 trajectoires exécutant le moteur de production. Les tests vérifient le centrage et l’absence de retour en arrière, le rôle du STOP, les départages, la déconnexion, les annulations et les délais.
- `node tests/browser-roulette.mjs` avec Playwright et Chromium. Le test démarre une soirée isolée et mesure la rotation calculée par le navigateur par rapport à la flèche CSS. Il couvre les modes automatique et participatif, le départage du vote, les catégories, 221 playlists à noms longs, les trois écrans, le rechargement TV et la sélection enregistrée par la régie. Playwright est requis uniquement pour ce script. Les variables `DECLIC_PLAYWRIGHT_PATH` et `DECLIC_CHROMIUM_PATH` permettent de pointer vers des installations existantes.
- La cadence audio perçue, le Wi-Fi et le matériel Batocera restent à vérifier en soirée.

Retour arrière. Revenir au commit précédent sur `show-experience` avec `git revert`, au salon et hors d’un tirage en cours. Les soirées et archives ne nécessitent aucune migration.
