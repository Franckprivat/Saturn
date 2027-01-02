# Organisation du code

Saturn est composé de trois applications qui partagent la même API.

```
Saturn/
├── backend/           API et temps réel (NestJS, Prisma, Socket.IO, better-auth)
├── frontend-web/      Site et application web (Next.js)
├── frontend-mobile/   Application mobile (Expo, React Native)
├── nginx/             Proxy d'entrée : HTTPS, routage, limites de débit
├── livekit/           Serveur audio des salons vocaux
├── scripts/           Sauvegardes et outils d'exploitation
└── docs/              Documentation (architecture, sécurité, captures)
```

## backend/

Un dossier par domaine métier. Chacun contient son module (`*.module.ts`), ses routes (`*.controller.ts`), ses règles (`*.service.ts`), ses formats d'entrée validés (`dto/`) et ses tests (`*.spec.ts`).

| Dossier | Rôle |
|---|---|
| `src/main.ts` | Démarrage : Express, better-auth, CORS, anti-CSRF, NestJS |
| `src/app.module.ts` | Assemblage des modules, gardes globales (session, limite de débit) |
| `src/auth/` | Sessions better-auth, garde de session, règles de mot de passe et de pseudo |
| `src/common/` | Outils transverses : origines autorisées, limites temps réel, adaptateur Redis, thèmes |
| `src/prisma/` | Accès à la base PostgreSQL |
| `src/users/` | Profil de l'utilisateur et profils publics |
| `src/friends/` | Recherche de personnes, demandes d'ami, blocages, suggestions |
| `src/conversations/` | Discussions privées et groupes, listes, verrouillage par code, export |
| `src/messages/` | Messages, réactions, sondages, favoris, messages programmés et éphémères, IA |
| `src/chat/` | Temps réel Socket.IO : messages, présence, appels 1-1 et de groupe |
| `src/communities/` | Communautés, salons, rôles, invitations, bannissements |
| `src/reports/` | Signalements et modération |
| `src/calls/` | Journal des appels, serveurs STUN/TURN |
| `src/voice/` | Salons vocaux (jetons LiveKit) |
| `src/upload/` | Envoi et stockage des fichiers (disque ou Cloudflare R2) |
| `src/push/` | Notifications push |
| `src/profile-share/` | Lien et QR code de profil |
| `src/demo/` | Compte de démonstration |
| `prisma/` | Schéma de la base et migrations |
| `test/` | Tests d'intégration sur une vraie base |

## frontend-web/

| Dossier | Rôle |
|---|---|
| `app/` | Pages (une route = un dossier). Pages publiques : accueil, blog, aide, fonctionnalités, nouveautés, légal. Pages connectées : chat, amis, communautés, appels, profil, modération |
| `middleware.ts` | Routes protégées : sans session, retour à l'accueil |
| `components/layout/` | Cadre de l'application : barre latérale, panneaux, pied de page, activité |
| `components/auth/` | Connexion, inscription, compte démo, règles de mot de passe |
| `components/ui/` | Briques communes : avatar, icônes, logo, chargements, notifications |
| `components/chat/` | Discussion : liste, messages, saisie, panneaux contact et groupe, thèmes |
| `components/calls/` | Appels audio et vidéo, 1-1 et de groupe |
| `components/communities/` | Communautés : salons, réglages, membres, invitations |
| `components/moderation/` | Signalement |
| `components/profile/` | Profil : photo, partage, QR code, notifications push |
| `components/media/` | Images et fichiers : aperçu, envoi, visionneuse |
| `components/emoji/` | Sélecteur d'emojis et réactions |
| `components/landing/`, `help/`, `seo/` | Site public : accueil, centre d'aide, référencement |
| `hooks/` | Logique réutilisable : socket, appels, salons vocaux, enregistrement vocal |
| `store/` | État partagé (Zustand) : discussions, appels, présence, thème |
| `lib/` | Fonctions sans interface : client API, contenus du blog et de l'aide, médias, SEO |

## frontend-mobile/

| Dossier | Rôle |
|---|---|
| `app/` | Écrans (Expo Router). `(tabs)/` : onglets Discussions, Amis, Communautés, Appels, Profil. `_layout.tsx` protège les écrans connectés |
| `components/ui/` | Briques communes : avatar, icônes, feuilles de choix, barre d'onglets, écran de lancement |
| `components/chat/` | Discussion : bulles, actions, sondages, messages vocaux, thèmes |
| `components/call/` | Écrans d'appel |
| `components/community/` | Communautés et signalement |
| `components/profile/` | Profil : QR code, recadrage de photo, règles de mot de passe |
| `components/emoji/` | Sélecteur d'emojis |
| `hooks/` | Temps réel, appels, enregistrement vocal |
| `store/` | État partagé : session, discussions, appels, présence, brouillons |
| `lib/` | Client API, authentification, socket, WebRTC, formats |
