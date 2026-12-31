# Saturn — application mobile

Application iOS / Android de Saturn, construite avec **Expo** (SDK 58, expo-router).
Elle parle au même backend NestJS que le site : authentification better-auth,
API REST et temps réel Socket.IO.

## Écrans

| Onglet | Contenu |
|---|---|
| **Discussions** | Liste des DM et groupes (aperçu, non-lus, en ligne, « écrit… »), création de groupe |
| **Chat** | Messages en temps réel, réponses, réactions, modification / suppression, photos, accusés ✓ / ✓✓, chargement de l'historique |
| **Amis** | Liste (en ligne / vu à…), demandes reçues et envoyées, recherche et ajout, retirer / bloquer |
| **Communautés** | Liste, invitations reçues, rejoindre par lien ou code, créer ; salons textuels d'une communauté et membres |
| **Profil** | Photo, pseudo, bio, déconnexion |
| **Appels** | Appels audio et vidéo dans les DM, compatibles avec le site (voir plus bas) ; journal d'appels du compte (le même que sur le site) : tous, manqués, ouvrir la discussion, supprimer |

Pas encore sur mobile : salons vocaux (LiveKit), notifications push.

## Lancer en développement

1. Démarrer le backend (voir le README à la racine) sur le port 3001.
2. Installer et lancer l'app :

   ```bash
   cd frontend-mobile
   npm install
   npm start          # puis scanner le QR code avec Expo Go
   ```

Sans configuration, l'app vise `http://<IP de ta machine>:3001`, déduite de
l'adresse du serveur Expo : le téléphone doit être sur le même réseau Wi-Fi
que l'ordinateur. Pour viser un autre serveur, crée `frontend-mobile/.env` :

```bash
# Origine du serveur : auth (/api/auth), Socket.IO, fichiers /uploads
EXPO_PUBLIC_SERVER_URL=https://saturn.example.com
# Base des routes NestJS : derrière Nginx c'est <origine>/api
EXPO_PUBLIC_API_URL=https://saturn.example.com/api
```

`npm run web` ouvre aussi l'app dans le navigateur (pratique pour développer) :
ajoute alors `http://localhost:8081` à `ALLOWED_ORIGINS` côté backend.

## Appels audio et vidéo

Les appels passent directement d'un appareil à l'autre (WebRTC), comme sur le
site : le serveur ne transmet que la sonnerie. Un téléphone peut appeler le site
et inversement. On appelle depuis les boutons caméra et téléphone en haut d'une
discussion privée.

**Les appels ne fonctionnent pas dans Expo Go**, qui ne contient pas le module
natif `react-native-webrtc`. Le reste de l'app y marche normalement, et les
boutons d'appel expliquent qu'il faut la version installée. Il faut donc
installer une fois une *version de développement* de Saturn sur le téléphone.
Ensuite, `npm start` fonctionne comme avec Expo Go : on scanne le QR code avec
l'appli Saturn installée au lieu d'Expo Go.

### Android, avec le cloud d'Expo (conseillé, gratuit)

1. Crée un compte gratuit sur https://expo.dev.
2. Dans `frontend-mobile/` :

   ```bash
   npm install
   npx eas-cli login
   npx eas-cli build --profile development --platform android
   ```

   La première fois, réponds oui pour créer le projet EAS et la clé Android.
3. À la fin, EAS affiche un lien et un QR code : ouvre-le sur le téléphone et
   installe le fichier `.apk` (autorise l'installation depuis le navigateur si
   Android le demande).
4. Lance `npm start` sur l'ordinateur et scanne le QR code avec l'appli Saturn.

### Android, sur ton ordinateur (sans compte)

Installe Android Studio (avec le SDK Android), active le *débogage USB* sur le
téléphone, branche-le, puis :

```bash
npx expo run:android
```

La première compilation prend une dizaine de minutes.

### iPhone

Même principe avec `--platform ios`, mais Apple exige un compte Apple Developer
(99 $ par an) pour installer l'appli sur un vrai iPhone.

### À réinstaller quand ?

Seulement quand un module natif est ajouté ou mis à jour (le `package.json`
change dans `dependencies` avec un module natif, ou `app.json` change). Les
changements d'écrans et de logique arrivent à chaud, sans réinstaller.

### Limites actuelles

- **Serveur TURN :** sans relais TURN, environ 10 à 20 % des appels entre deux
  réseaux différents (4G, réseaux d'entreprise) ne se connectent pas. Sur le
  même Wi-Fi, ça marche toujours. Le backend lit déjà `TURN_URLS` et
  `TURN_SECRET` (voir `backend/src/calls/ice-servers.ts`) ; il reste à installer
  coturn sur le serveur.
- **Appli fermée :** un appel ne sonne que si l'appli est ouverte à l'écran
  (ou vient d'être quittée). Faire sonner un téléphone verrouillé demande des notifications push
  d'appel (pas encore fait).
- Appels à deux uniquement (DM), comme sur le site.

## Authentification

Le backend active le plugin `@better-auth/expo`. L'app stocke le cookie de
session dans le stockage sécurisé du téléphone (`expo-secure-store`) et le
renvoie elle-même à chaque requête REST et à la connexion Socket.IO.
Le schéma de l'app (`saturn://`, variable `MOBILE_APP_SCHEME` côté backend)
est une origine de confiance ; hors production, Expo Go (`exp://`) l'est aussi.

## Structure

```
app/                 écrans (expo-router)
  (tabs)/            Discussions, Amis, Communautés, Appels, Profil
  chat/[id].tsx      conversation (DM, groupe ou salon), boutons d'appel
  community/[id].tsx salons et membres d'une communauté
  login.tsx, signup.tsx, new-group.tsx
components/          avatar, boutons, champs, bulles de message
  call/              écran d'appel et logique WebRTC (même signalisation que le site)
hooks/use-realtime.ts  pont Socket.IO → stores
lib/                 config, client better-auth, API REST, socket, formats
store/               stores Zustand (discussions, présence, profil)
```

## Vérifications

```bash
npm run typecheck
npm run lint
```
