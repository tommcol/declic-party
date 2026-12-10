# Cartoucheur — reprise de la liaison

En mode soirée, le Cartoucheur affiche si la commande a été transmise, si la régie est indisponible ou si aucun écran TV ne reçoit le visuel. « Commande transmise » confirme l'acheminement par le serveur. Le volume et l’activation audio restent pilotés par le navigateur de sortie.

La régie reçoit les commandes par sa connexion habituelle à la soirée. Sa reconnexion rend les commandes de nouveau disponibles pour la tablette déjà associée. Un clic pendant l’indisponibilité doit être répété lorsque la régie revient. Une erreur sur un effet laisse l’association active. La clôture de la soirée demande le code de la suivante.

Le test serveur simule la disparition des destinataires, une commande inconnue et la reconnexion de la régie. La répétition Chromium vérifie la persistance de l’association lors du rechargement du Cartoucheur, le message en l’absence d’écran et la diffusion de la banque sonore vers la régie puis vers la TV.

## Sortie audio avec deux TV

Le scénario Chromium du Blind test ouvre deux écrans TV dans le même profil navigateur que la régie. Il déclenche un cartoucheur associé pendant un extrait et compte les démarrages des sons dans Web Audio. La première TV active joue le jingle une fois et l’extrait continue. La deuxième TV prend ensuite la sortie, avec reprise à la position courante. Une commande audio encore destinée à la première est ignorée. La régie reprend l’extrait et les jingles lorsque la deuxième TV libère le son.

Le scénario emploie des fichiers audio synthétiques pour distinguer de manière fiable le jingle et l’extrait. La disponibilité du fichier Kenney d’origine est contrôlée par la répétition du Cartoucheur. Les sorties physiques et la diffusion hors de ce profil navigateur restent à vérifier.

## Fichiers audio personnels pendant une manche

Le scénario Chromium importe deux fichiers WAV via le Cartoucheur, recharge la fenêtre et retrouve les deux commandes avec l’association existante. Sur la TV active, le fichier illisible affiche un message en français. Le fichier valide joué ensuite se superpose à l’extrait, sans redémarrage ni arrêt de la musique et sans lecture côté régie ou TV secondaire. Le fichier valide passe par le stockage et la route média du Cartoucheur. Les WAV sont des données de test générées à la volée.

## Changement de sortie pendant le chargement d’un son

Lorsque la régie ou une TV cède la sortie audio, elle annule les téléchargements de sons du cartoucheur et arrête ceux qu’elle joue déjà. Un décodage entamé ne peut plus démarrer un son après le transfert. La sortie active traite normalement les nouvelles commandes.

Le scénario Chromium retient la réponse d’un fichier audio personnel sur la première TV, transfère le son vers la seconde, puis libère la réponse. Il vérifie qu’aucune lecture tardive ne démarre sur la première TV et que la seconde diffuse toujours la prochaine commande.

## Plusieurs fichiers audio au même moment

Le cartoucheur lit jusqu’à trois fichiers en parallèle. Si un quatrième démarre, le plus ancien cède sa place. Les crêtes des fichiers forts sont atténuées avant le réglage de volume des effets. Les sons déjà doux gardent leur niveau relatif. L’extrait conserve sa propre source et son réglage de volume.

Un test Node envoie cinq effets simultanément, contrôle quels sons s’arrêtent, le gain de chaque fichier et la continuité de la source musicale. La recette Chromium vérifie la lecture d’un WAV importé pendant l’extrait et les transferts de sortie. L’équilibre perçu et le niveau du mix complet restent à vérifier à l’écoute sur le matériel de la salle.
