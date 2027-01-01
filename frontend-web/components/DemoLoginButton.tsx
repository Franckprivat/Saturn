'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';

type DemoInfo = { enabled: boolean; email?: string; password?: string };

/**
 * Connexion en un clic au compte démo partagé (recruteurs, visiteurs).
 * Ne s'affiche que si le backend a activé la démo (DEMO_ACCOUNT_ENABLED=true).
 */
export function DemoLoginButton({ className = '' }: { className?: string }) {
  const [demo, setDemo] = useState<DemoInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<DemoInfo>('/demo').then((res) => setDemo(res.data)).catch(() => {});
  }, []);

  if (!demo?.enabled || !demo.email || !demo.password) return null;

  const handleClick = async () => {
    setError('');
    setLoading(true);
    const { error: authError } = await authClient.signIn.email({
      email: demo.email!,
      password: demo.password!,
    });
    if (authError) {
      setError(authError.message || 'Connexion au compte démo impossible');
      setLoading(false);
      return;
    }
    // Navigation complète : le cache du routeur peut encore contenir la
    // redirection vers /login obtenue avant la connexion.
    window.location.assign('/chat');
  };

  return (
    <div className={`rounded-xl border border-dashed border-[#C17629]/40 bg-white/60 px-4 py-3 ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className="font-bold text-[15px] text-[#C17629] hover:underline disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? 'Connexion au compte démo…' : 'Essayer sans inscription, avec le compte démo →'}
      </button>
      <p className="mt-1 text-sm text-[#6B655C]">
        Identifiants : {demo.email} / {demo.password}
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-[#B42318]">{error}</p>}
    </div>
  );
}
