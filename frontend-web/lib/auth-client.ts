import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  // NEXT_PUBLIC_AUTH_URL = origine du serveur (sans /api)
  // better-auth append automatiquement /api/auth → /api/auth/sign-in/email etc.
  baseURL: process.env.NEXT_PUBLIC_AUTH_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
});

// ── Session partagée ──
// Une page de l'app demandait la session 4 à 5 fois au chargement (barre de
// navigation, page, socket, événements temps réel), soit autant d'allers-retours
// vers le serveur. On partage la même requête et on garde la réponse quelques
// secondes ; toute connexion, inscription ou déconnexion efface ce cache.
type SessionResult = Awaited<ReturnType<typeof authClient.getSession>>;
const SESSION_TTL_MS = 10_000;
let shared: { at: number; promise: Promise<SessionResult> } | null = null;

if (typeof window !== 'undefined') {
  authClient.$store.listen('$sessionSignal', () => { shared = null; });
}

export function getSession(): Promise<SessionResult> {
  if (shared && Date.now() - shared.at < SESSION_TTL_MS) return shared.promise;
  const promise = authClient.getSession();
  const entry = { at: Date.now(), promise };
  shared = entry;
  // Une erreur ne doit pas rester en cache
  promise.then((r) => { if (r.error && shared === entry) shared = null; }, () => { if (shared === entry) shared = null; });
  return promise;
}
