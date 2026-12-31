'use client';

import Link from 'next/link';
import { authClient } from '@/lib/auth-client';
import { DemoLoginButton } from '@/components/DemoLoginButton';

const primary =
  'inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-white font-bold text-[15px] bg-[#C96442] hover:bg-[#B5573A] transition-colors';
const secondary =
  'inline-flex items-center justify-center px-6 py-3.5 rounded-xl font-bold text-[15px] text-[#2B2A27] bg-white border border-[rgba(60,52,40,0.18)] hover:border-[#2B2A27] transition-colors';

/**
 * Boutons d'entrée de la page d'accueil.
 * Un visiteur voit « Créer un compte » / « Se connecter » (et la démo si elle est activée) ;
 * quelqu'un de déjà connecté va directement à ses discussions.
 * Sans ça, un lien vers /chat renvoyait un visiteur sur l'accueil (middleware) : le bouton semblait ne rien faire.
 */
export function LandingActions({ showDemo = true }: { showDemo?: boolean }) {
  const { data: session } = authClient.useSession();

  if (session?.user) {
    return (
      <div className="flex flex-col sm:flex-row gap-3">
        <Link href="/chat" prefetch={false} className={primary}>
          Ouvrir mes discussions
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 w-full max-w-md">
      <div className="flex flex-col sm:flex-row gap-3">
        <Link href="/signup" className={`${primary} sm:flex-1`}>
          Créer un compte
        </Link>
        <Link href="/login" className={`${secondary} sm:flex-1`}>
          Se connecter
        </Link>
      </div>
      {showDemo && <DemoLoginButton />}
    </div>
  );
}

/** Lien de l'en-tête : « Se connecter », ou « Mes discussions » si on l'est déjà. */
export function HeaderAction() {
  const { data: session } = authClient.useSession();
  const href = session?.user ? '/chat' : '/login';
  return (
    <Link
      href={href}
      prefetch={false}
      className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold text-[#C96442] bg-white hover:bg-[#F5F4EE] shadow-sm transition-colors whitespace-nowrap"
    >
      {session?.user ? 'Mes discussions' : 'Se connecter'}
    </Link>
  );
}
