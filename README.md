# Saturn

Saturn est une messagerie en temps réel : messages privés, groupes, communautés avec salons textuels et vocaux, appels audio et vidéo. Le projet comprend une application web et une application mobile qui partagent le même backend.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-SDK_58-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)

## Application web

| Conversation | Communauté | Profil |
|:---:|:---:|:---:|
| ![Conversation](docs/chat.png) | ![Communauté](docs/communities.png) | ![Profil](docs/profile.png) |

- Conversations privées et de groupe en temps réel, avec réactions, réponses, messages épinglés et accusés de lecture
- Pièces jointes : images, vidéos, audio et PDF
- Amis et profils publics avec QR code
- Communautés avec catégories, salons textuels, salons vocaux et liens d'invitation
- Appels audio et vidéo dans le navigateur (WebRTC)
- Thèmes personnalisables, notifications push, interface adaptée au mobile
- Authentification par session, routes protégées par défaut, limitation des requêtes

## Application mobile

Application iOS et Android construite avec Expo. Elle donne accès aux discussions, aux amis, aux communautés et au profil. Les appels et les salons vocaux ne sont pas encore disponibles sur mobile.

![Application mobile](docs/mobile.png)

Détails : [`frontend-mobile/README.md`](frontend-mobile/README.md).

## Stack technique

| Partie | Technologies |
|---|---|
| Web | Next.js 16, React 19, Zustand, Tailwind CSS 4 |
| Mobile | Expo SDK 58, expo-router |
| Backend | NestJS 11, Socket.IO, better-auth, Prisma 7 |
| Données | PostgreSQL 16, Redis |
| Voix et vidéo | WebRTC, LiveKit |
| Infrastructure | Docker Compose, Nginx, GitHub Actions |

```
backend/          API NestJS et schéma Prisma
frontend-web/     application web Next.js
frontend-mobile/  application mobile Expo
nginx/            reverse proxy
livekit/          serveur des salons vocaux
```

## Démarrage

Prérequis : Node.js 20+, Docker et Docker Compose.

```bash
git clone https://github.com/Franckprivat/Saturn.git
cd Saturn
cp .env.example .env
```

Renseignez dans `.env` les identifiants PostgreSQL, `BETTER_AUTH_SECRET` et `LIVEKIT_API_SECRET`. Chaque variable est décrite dans [`.env.example`](.env.example).

```bash
docker compose up -d --build
```

L'application est disponible sur http://localhost.

**Développement sans Docker** (seule la base reste dans Docker) :

```bash
docker compose up -d db
cd backend && cp .env.example .env && npm install && npx prisma migrate deploy && npm run dev
cd frontend-web && npm install && npm run dev      # dans un second terminal
```

`npm run dev` est le mode développement : le code n'est pas minifié et chaque page se compile à la première visite, donc le site paraît plus lent qu'en vrai. Pour juger de la fluidité, lance la version de production : `npm run prod` dans `frontend-web` (construit le site puis le sert sur http://localhost:3000).

**Application mobile** (backend lancé sur le port 3001) :

```bash
cd frontend-mobile && npm install && npm start     # puis scanner le QR code avec Expo Go
```

**Compte de démonstration** : avec `DEMO_ACCOUNT_ENABLED=true`, le bouton « Essayer le compte démo » de la page de connexion ouvre un compte d'exemple (`demo@example.com` / `saturn-demo`).

## Tests

```bash
cd backend && npm test
cd frontend-web && npm run build
cd frontend-mobile && npm run typecheck
```

La CI GitHub Actions exécute à chaque pull request le lint, les tests unitaires, les tests d'intégration sur PostgreSQL, la compilation du site et la vérification de l'application mobile.

## Auteur

Franck Privat KIEMDE, en recherche d'une alternance en développement logiciel.

[GitHub](https://github.com/Franckprivat) · [LinkedIn](https://www.linkedin.com/in/franck-k-35451418a/)
