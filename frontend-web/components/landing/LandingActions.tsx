'use client';

import Link from 'next/link';
import { authClient } from '@/lib/auth-client';
import { DemoLoginButton } from '@/components/auth/DemoLoginButton';

const primary =
  'inline-flex items-center justify-center px-7 py-3.5 rounded-full text-white font-bold text-[16px] bg-[#9D5A14] hover:bg-[#7A4410] transition-colors';
const secondary =
  'inline-flex items-center justify-center px-7 py-3.5 rounded-full font-bold text-[16px] text-[#2B2A27] bg-transparent border-2 border-[#2B2A27] hover:bg-[#2B2A27] hover:text-white transition-colors';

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
