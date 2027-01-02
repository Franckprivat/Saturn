'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { AuthLayout, AuthInput, AuthButton, AuthError } from '@/components/auth/AuthLayout';
import { DemoLoginButton } from '@/components/auth/DemoLoginButton';

// N'accepte que les chemins internes (« //site.com » mènerait hors de l'app)
function safeRedirect(target: string | null) {
  // Redirection interne uniquement (pas de « //site.com », « /\\site.com » ni d'URL absolue)
  return target && /^\/(?![/\\])/.test(target) ? target : '/chat';
}

export default function LoginPage() {
  const searchParams = useSearchParams();
  // E-mail ou pseudo : le serveur reconnaît un pseudo à l'absence de « @ »
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const loginError = submitted && !login.trim() ? 'Indique ton adresse e-mail ou ton pseudo.' : '';
  const passwordError = submitted && !password ? 'Indique ton mot de passe.' : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitted(true);
    if (!login.trim()) { document.getElementById('login-id')?.focus(); return; }
    if (!password) { document.getElementById('login-password')?.focus(); return; }
    setLoading(true);
    const { error: authError } = await authClient.signIn.email({ email: login.trim(), password });
    if (authError) {
      setError(authError.code === 'EMAIL_NOT_VERIFIED'
        ? 'Confirme d\'abord ton adresse : un nouveau lien vient de t\'être envoyé par e-mail.'
        : authError.code === 'INVALID_EMAIL_OR_PASSWORD'
          ? 'Cet identifiant et ce mot de passe ne vont pas ensemble. Vérifie l’orthographe et les majuscules, ou clique sur « Oublié ? ».'
          : authError.message || 'La connexion a échoué. Vérifie ta connexion à Internet, puis réessaie.');
      setLoading(false);
      return;
    }
    // Navigation complète : le cache du routeur peut encore contenir la
    // redirection vers /login obtenue avant la connexion.
    window.location.assign(safeRedirect(searchParams.get('redirect')));
  };

  return (
    <AuthLayout tagline={['Vos conversations', 'vous attendent.']}>
      <div className="mb-7">
        <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-[#2B2A27] mb-1">Bon retour !</h1>
        <p className="text-sm text-[#6B655C]">Connecte-toi pour reprendre la discussion</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <AuthInput
          id="login-id" label="E-mail ou pseudo" value={login} onChange={setLogin}
          placeholder="jean@exemple.com ou jean_dupont" autoComplete="username" error={loginError}
        />
        <AuthInput
          id="login-password" label="Mot de passe" type="password" value={password} onChange={setPassword}
          placeholder="Ton mot de passe" autoComplete="current-password" error={passwordError}
          action={<a href="/forgot-password" className="text-xs font-medium text-[#9D5A14] hover:text-[#7A4410] transition-colors">Oublié ?</a>}
        />

        <AuthError message={error} />
        <AuthButton loading={loading}>Se connecter</AuthButton>
      </form>

      <DemoLoginButton className="mt-4" />

      <p className="text-center text-sm mt-7 text-[#6B655C]">
        Pas encore de compte ?{' '}
        <a href="/signup" className="font-semibold text-[#9D5A14] hover:text-[#7A4410] transition-colors">Créer un compte</a>
      </p>
    </AuthLayout>
  );
}
