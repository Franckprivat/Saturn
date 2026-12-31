<div align="center">

# Saturn

Messagerie en temps réel : messages privés, groupes, communautés avec salons, appels audio et vidéo.
Une application web, et une application mobile qui utilise le même serveur.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Expo](https://img.shields.io/badge/Expo-SDK_58-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

</div>

## Sommaire

1. [L'application web](#1-lapplication-web)
2. [L'application mobile](#2-lapplication-mobile)
3. [Architecture](#3-architecture)
4. [Lancer le projet](#4-lancer-le-projet)
5. [Configuration](#5-configuration)
6. [Tests](#6-tests)
7. [Méthode de travail](#7-méthode-de-travail)
8. [Feuille de route](#8-feuille-de-route)
9. [Auteur](#9-auteur)

---

## 1. L'application web

Saturn réunit dans une seule application les conversations privées et de groupe d'une messagerie classique et les communautés à salons d'un serveur Discord. Tout se met à jour en direct, sans recharger la page.

| Conversation | Communauté |
|:---:|:---:|
| ![Conversation privée avec réactions et accusés de lecture](docs/chat.png) | ![Communauté avec salons textuels, salon vocal et membres](docs/communities.png) |
| **Profil** | |
| ![Profil avec bio et QR code à partager](docs/profile.png) | |

### Fonctionnalités

**Messages**
- Conversations privées et de groupe en temps réel (Socket.IO)
- Indicateur « en train d'écrire », réactions, réponses, messages épinglés
- Accusés de lecture : envoyé, reçu, lu
- Pièces jointes : images, vidéos, audio, PDF et texte, avec vérification du type réel du fichier

**Amis et profils**
- Demandes d'ami (envoyer, accepter, refuser), blocage
- Profil public avec bio, liens et QR code à partager
- Avatar : photo, dégradé de couleurs ou avatar généré (DiceBear)

**Communautés**
- Catégories, salons textuels et salons vocaux
- Liens d'invitation, gestion des membres
- Salons vocaux à plusieurs via un serveur média LiveKit

**Appels**
- Appels audio et vidéo en WebRTC, directement entre navigateurs
- Historique des appels
- Serveur relais TURN pris en charge, pour les réseaux qui bloquent les connexions directes

**Confort**
- 6 thèmes et 8 couleurs d'accent, changeables à la volée
- Notifications push quand l'application est fermée (optionnel)
- Mise en page adaptée au téléphone, à la tablette et à l'ordinateur
- Compte de démonstration pour essayer sans s'inscrire

**Sécurité**
- Connexion par e-mail et mot de passe (better-auth) : sessions, mot de passe oublié, vérification d'e-mail optionnelle
- Toutes les routes de l'API exigent une session, sauf celles marquées publiques
- En-têtes de sécurité (Helmet), Content-Security-Policy, limitation du nombre de requêtes, liste d'origines autorisées
- Le créateur d'un groupe ne peut pas en être exclu et reste le seul à gérer les administrateurs

---

## 2. L'application mobile

Une application iOS et Android construite avec Expo (React Native). Elle se connecte au même backend que le site : mêmes comptes, mêmes conversations, mises à jour en direct.

![Application mobile : discussions, conversation de groupe, communauté et profil](docs/mobile.png)

| Onglet | Contenu |
|---|---|
| Discussions | Conversations privées et groupes, non-lus, présence, création de groupe |
| Chat | Messages en temps réel, réponses, réactions, photos, accusés de lecture |
| Amis | Liste, demandes reçues et envoyées, recherche, blocage |
| Communautés | Rejoindre par lien ou code, créer, salons textuels et membres |
| Profil | Photo, pseudo, bio, déconnexion |

Pas encore disponible sur mobile : salons vocaux, appels et notifications push.

Détails et configuration : [`frontend-mobile/README.md`](frontend-mobile/README.md).

---

## 3. Architecture

```mermaid
flowchart LR
    W["Navigateur (Next.js)"]
    M["Application mobile (Expo)"]
    N["Nginx"]
    FE["Serveur Next.js"]
    API["API NestJS + Socket.IO"]
    DB[("PostgreSQL")]
    R[("Redis")]
    LK["LiveKit (salons vocaux)"]
    S3[("Cloudflare R2, optionnel")]

    W --> N
    M --> N
    N -->|"/"| FE
    N -->|"/api, /socket.io"| API
    N -->|"/livekit"| LK
    API --> DB
    API --> R
    API --> S3
    W <-->|"WebRTC (appels)"| W
```

Le navigateur ne parle qu'à Nginx, qui envoie les pages vers Next.js et l'API, le temps réel et la voix vers le backend et LiveKit. Redis permet de lancer plusieurs instances du backend en partageant les événements Socket.IO.

| Partie | Technologie |
|---|---|
| Site web | Next.js 16 (App Router), React 19, Zustand, Tailwind CSS 4 |
| Application mobile | Expo SDK 58, expo-router, Zustand |
| API | NestJS 11, Socket.IO, better-auth |
| Données | PostgreSQL 16, Prisma 7 |
| Voix et vidéo | WebRTC pour les appels, LiveKit pour les salons vocaux |
| Infrastructure | Docker Compose, Nginx, Redis, GitHub Actions |

```
Saturn/
├── backend/          API NestJS et schéma Prisma
├── frontend-web/     site Next.js
├── frontend-mobile/  application Expo
├── nginx/            configuration du proxy (HTTP et modèle HTTPS)
├── livekit/          configuration du serveur vocal
├── scripts/          sauvegarde de la base et des fichiers
└── docker-compose.yml
```

---

## 4. Lancer le projet

Prérequis : Node.js 20 ou plus, npm, Docker et Docker Compose.

```bash
git clone https://github.com/Franckprivat/Saturn.git
cd Saturn
cp .env.example .env
```

Dans `.env`, remplis au minimum les identifiants Postgres (les mêmes dans `DATABASE_URL` et `BETTER_AUTH_DATABASE_URL`), `BETTER_AUTH_SECRET` et `LIVEKIT_API_SECRET`. Pour générer un secret :

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Avec Docker (le plus simple)

```bash
docker compose up -d --build
```

Le site est sur **http://localhost**. Pour arrêter : `docker compose down` (ajoute `-v` pour effacer la base).

Pour développer avec rechargement automatique dans Docker :

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up
```

### Sans Docker pour le code

La base reste dans Docker, le backend et le site tournent sur ta machine.

```bash
# 1. Base de données (port 5433)
docker compose up -d db

# 2. Backend
cd backend
cp .env.example .env       # mêmes identifiants Postgres, hôte localhost:5433
npm install
npx prisma migrate deploy
npm run dev                # http://localhost:3001

# 3. Site web, dans un autre terminal
cd frontend-web
npm install
npm run dev                # http://localhost:3000
```

### Application mobile

Le backend doit tourner sur le port 3001.

```bash
cd frontend-mobile
npm install
npm start                  # scanne le QR code avec Expo Go
```

Le téléphone doit être sur le même réseau Wi-Fi que l'ordinateur.

### Compte de démonstration

Mets `DEMO_ACCOUNT_ENABLED=true` dans `.env` (ou dans `backend/.env` sans Docker), redémarre le backend, puis clique sur « Essayer le compte démo » sur la page d'accueil ou de connexion.

| E-mail | Mot de passe |
|---|---|
| `demo@example.com` | `saturn-demo` |

Le compte a déjà des amis, des conversations, un groupe et une communauté. Il est partagé : on ne peut pas changer son e-mail ou son mot de passe ni le supprimer, et ses données sont remises à zéro à chaque redémarrage du backend.

---

## 5. Configuration

Le fichier [`.env.example`](.env.example) décrit chaque variable. Les principales :

| Variable | Obligatoire | Rôle |
|---|:---:|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | oui | Identifiants de la base |
| `DATABASE_URL`, `BETTER_AUTH_DATABASE_URL` | oui | Connexion à la base (Prisma et better-auth) |
| `BETTER_AUTH_SECRET` | oui | Secret de signature des sessions |
| `BETTER_AUTH_URL`, `ALLOWED_ORIGINS` | oui | Adresse publique de l'API et origines autorisées |
| `LIVEKIT_API_SECRET` | oui (Docker) | Secret partagé avec le serveur vocal |
| `PUBLIC_URL` | non | Adresse vue par le navigateur (défaut `http://localhost`). Après un changement, relance `docker compose up -d --build` |
| `LIVEKIT_NODE_IP` | non | IP publique du serveur, nécessaire en production pour les salons vocaux |
| `SMTP_*`, `REQUIRE_EMAIL_VERIFICATION` | non | Envoi d'e-mails (mot de passe oublié, vérification) |
| `TURN_URLS`, `TURN_SECRET` | non | Relais TURN pour les appels |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | non | Notifications push (`npx web-push generate-vapid-keys`) |
| `R2_*` | non | Stockage des fichiers sur Cloudflare R2 (sinon sur disque) |
| `DEMO_ACCOUNT_ENABLED` | non | Active le compte de démonstration |
| `TRUST_PROXY` | non | Valeur `trust proxy` d'Express si le backend est derrière un autre proxy |

### En production

- N'expose que Nginx. Le port du backend reste privé : la limitation des connexions lit l'IP envoyée par Nginx.
- HTTPS : un modèle prêt à l'emploi est dans `nginx/nginx.https.conf.example`, avec les étapes en tête du fichier.
- Salons vocaux : ouvre aussi `7881/tcp` et `50000-50100/udp` sur le pare-feu.
- Sauvegardes : `./scripts/backup.sh` sauvegarde la base et les fichiers dans `backups/` et garde les 14 dernières. À lancer par cron.
- Les migrations s'appliquent au démarrage du conteneur. Hors Docker, lance `npx prisma migrate deploy` après chaque mise à jour.

---

## 6. Tests

```bash
cd backend && npm test             # tests unitaires
cd backend && npm run lint:ci      # lint
cd frontend-web && npm run build   # compilation du site
cd frontend-mobile && npm run typecheck && npm run lint
```

Les tests d'intégration lancent l'API sur une vraie base de test et vérifient les règles d'accès (sessions, droits dans les groupes, bannissements, validation des entrées) :

```bash
cd backend
# DATABASE_URL, BETTER_AUTH_DATABASE_URL et BETTER_AUTH_SECRET pointent vers une base de test
npx prisma migrate deploy
npm run build && npm run test:e2e
```

La CI GitHub Actions lance tout cela à chaque push, avec un Postgres 16 pour les tests d'intégration.

---

## 7. Méthode de travail

Chaque changement passe par une branche, une pull request et la CI avant d'être fusionné. Le détail (contenu de la CI, tests, sécurité, conventions, place de l'assistant IA) est dans [`docs/methode-de-travail.md`](docs/methode-de-travail.md).

---

## 8. Feuille de route

- [ ] Salons vocaux, appels et notifications push sur mobile
- [ ] Rôles et modération dans les communautés
- [ ] Recherche dans les messages
- [ ] Tests de bout en bout (Playwright)

---

## 9. Auteur

**Franck Privat KIEMDE**, en recherche d'une alternance en développement logiciel.

[GitHub](https://github.com/Franckprivat) · [LinkedIn](https://www.linkedin.com/in/franck-k-35451418a/)
