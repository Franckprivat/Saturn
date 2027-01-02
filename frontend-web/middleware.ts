import { NextRequest, NextResponse } from 'next/server';

// Pages accessibles sans être connecté
const PUBLIC_ROUTES = ['/', '/login', '/signup', '/forgot-password', '/reset-password', '/fonctionnalites', '/nouveautes', '/blog'];

// Pages légales (conditions, confidentialité, cookies), centre d'aide, articles du blog et profils partagés (lien ou QR code)
const PUBLIC_PREFIXES = ['/legal/', '/u/', '/aide', '/blog/'];

// Liens d'invitation : on garde la destination après connexion
const INVITE_PREFIXES = ['/join/', '/communities/join/'];

// En HTTPS, better-auth préfixe le cookie avec __Secure-
const SESSION_COOKIES = ['better-auth.session_token', '__Secure-better-auth.session_token'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_ROUTES.includes(pathname) || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const hasSession = SESSION_COOKIES.some((name) => request.cookies.get(name)?.value);

  if (!hasSession) {
    // Liens d'invitation : connexion puis retour sur l'invitation
    if (INVITE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    // Tout le reste : la page d'accueil est le point d'entrée
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Exclut aussi les fichiers statiques de /public (logo.png, icônes…)
  // Les images d'aperçu (…/opengraph-image) restent publiques : les messageries
  // qui affichent l'aperçu d'un lien n'ont pas de session.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api|.*opengraph-image|.*\\.[a-zA-Z0-9]+$).*)'],
};
