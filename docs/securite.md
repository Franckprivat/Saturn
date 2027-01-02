# Sécurité de Saturn

Ce que le serveur protège, et ce qu'il ne peut pas protéger à lui seul.

## Accès aux données

- **Session obligatoire partout.** Toute route de l'API et toute connexion temps réel exige une session valide (cookie signé par `BETTER_AUTH_SECRET`). Sans session : `401`, et la connexion Socket.IO est refusée avant même d'être établie.
- **Chacun ne voit que ce qui le concerne.** Chaque lecture vérifie l'appartenance : participant de la discussion, membre de la communauté, destinataire du chuchotement. Les messages éphémères expirés, supprimés ou effacés pour soi ne sont plus renvoyés.
- **Pas d'e-mail exposé.** Les autres comptes ne voient que le pseudo, la photo et la bio.
- **Annuaire non aspirable.** La recherche de personnes demande au moins 2 caractères, renvoie 20 résultats au maximum et est limitée à 40 recherches par minute.
- **Fichiers.** Seuls les images, sons, vidéos, PDF et textes sont acceptés, vérifiés sur leur contenu réel et renommés par le serveur. Ils ne peuvent jamais s'exécuter dans le site (CSP `sandbox`, `nosniff`). Un fichier dont le message est supprimé pour tous, ou a expiré, est effacé du stockage dès qu'aucun autre message, photo ou signalement ne l'utilise.

## Attaques depuis un autre site ou un script

- **Autres sites refusés.** Une requête qui modifie des données (`POST`, `PATCH`, `PUT`, `DELETE`) et une connexion WebSocket ne sont acceptées que depuis le site (`ALLOWED_ORIGINS`) ou l'appli mobile. Une page piégée ne peut rien faire avec la session d'un visiteur.
- **Limites de débit.**
  - Nginx : 10 requêtes/s par IP sur `/api/auth`, 30/s sur `/api`.
  - API : 200 requêtes/min par IP, moins sur les routes sensibles (upload, export, IA, code secret).
  - better-auth : limites plus strictes sur la connexion, l'inscription et le mot de passe oublié.
  - Temps réel : 20 messages d'affilée puis 1 par seconde par connexion.
- **Adresse IP fiable.** Nginx réécrit `X-Forwarded-For` : un client ne peut pas s'inventer une autre adresse pour contourner les limites.
- **Code secret des discussions verrouillées.** Stocké en empreinte scrypt. Après 5 erreurs, le compte est bloqué 15 minutes, puis 30, 60…, quelle que soit l'adresse IP.

## Configuration de production

- `BETTER_AUTH_SECRET` d'au moins 32 caractères aléatoires : **le serveur refuse de démarrer sans** (`NODE_ENV=production`).
- HTTPS obligatoire (modèle `nginx/nginx.https.conf.example`) : cookies `Secure`, HSTS.
- Le port du backend n'est pas publié : tout passe par Nginx. Postgres n'écoute que sur `127.0.0.1`.
- `LIVEKIT_API_SECRET` obligatoire pour les salons vocaux.

## Limites connues

- **Un compte connecté lit ses propres données par l'API.** C'est le fonctionnement normal d'une application web : ce que l'interface affiche, la personne connectée peut aussi le récupérer avec un script. La protection porte sur les données des autres.
- **Le code secret verrouille l'interface, pas l'API.** Quelqu'un qui a déjà la session ouverte (téléphone déverrouillé, cookie volé) peut lire une discussion verrouillée par l'API. C'est le même principe que le verrouillage par Face ID des messageries mobiles.
- **Pas de chiffrement de bout en bout.** Les messages sont chiffrés en transit (HTTPS) et stockés en clair en base : l'administrateur du serveur peut les lire. Le chiffrement de bout en bout demanderait une refonte (clés par appareil, protocole type Signal).
- **Liens de fichiers.** Un fichier reste accessible à qui possède son lien (nom aléatoire impossible à deviner), tant que son message existe.
- **Compteurs en mémoire.** Avec plusieurs instances du backend, les blocages du code secret et les limites temps réel sont comptés par instance.
