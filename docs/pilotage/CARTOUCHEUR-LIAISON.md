# Cartoucheur — reprise de la liaison

En mode soirée, le Cartoucheur affiche si la commande a été transmise, si la régie est indisponible ou si aucun écran TV ne reçoit le visuel. « Commande transmise » confirme l'acheminement par le serveur. Le volume et l’activation audio restent pilotés par le navigateur de sortie.

La régie reçoit les commandes par sa connexion habituelle à la soirée. Sa reconnexion rend les commandes de nouveau disponibles pour la tablette déjà associée. Un clic pendant l’indisponibilité doit être répété lorsque la régie revient. Une erreur sur un effet laisse l’association active. La clôture de la soirée demande le code de la suivante.

Le test serveur simule la disparition des destinataires, une commande inconnue et la reconnexion de la régie. La répétition Chromium vérifie la persistance de l’association lors du rechargement du Cartoucheur, le message en l’absence d’écran et la diffusion de la banque sonore vers la régie puis vers la TV.
