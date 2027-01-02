import { NextRequest, NextResponse } from 'next/server';
import { INVITE_PREFIXES, isPublicPath } from './lib/public-routes';

/**
 * Routes protégées : contrôle d'accès aux pages avant leur affichage.
 * - Visiteur non connecté sur une page privée (ou une adresse inconnue) : renvoyé à l'accueil.
 * - Lien d'invitation : connexion, puis retour sur l'invitation.
 * Le middleware ne lit que la présence du cookie ; le serveur vérifie la
 * session à chaque appel, et une session expirée ramène aussi à l'accueil (lib/api.ts).
 */

// En HTTPS, better-auth préfixe le cookie avec __Secure-
const SESSION_COOKIES = ['better-auth.session_token', '__Secure-better-auth.session_token'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.get(name)?.value);

  if (hasSession || isPublicPath(pathname)) return NextResponse.next();

  if (INVITE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.redirect(new URL('/', request.url));
}

export const config = {
  // Ni les fichiers de Next, ni l'API, ni les fichiers statiques (logo.png,
  // sitemap.xml, robots.txt…) : seules les pages passent par le contrôle.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api|.*\\.[a-zA-Z0-9]+$).*)'],
};
