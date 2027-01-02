'use client';

import { useState } from 'react';
import Link from 'next/link';
import { authClient } from '@/lib/auth-client';
import { AuthLayout, AuthInput, AuthButton, AuthError } from '@/components/auth/AuthLayout';
import { emailProblem } from '@/lib/credential-rules';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // L'erreur du champ n'apparaît qu'après un premier essai ou en quittant le champ
  const [touched, setTouched] = useState(false);
  const fieldError = touched ? emailProblem(email) ?? '' : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (emailProblem(email)) {
      document.getElementById('forgot-email')?.focus();
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Le client better-auth construit l'URL (évite /api/api/auth derrière Nginx)
      const { error: authError } = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (authError) throw new Error(authError.message);
      setSent(true);
    } catch {
      setError('Le lien n’a pas pu être envoyé. Vérifie ta connexion à Internet, puis réessaie.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout tagline={['Un oubli, ça arrive.', 'Reprenez la main.']}>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-[#2B2A27] mb-1">Mot de passe oublié</h1>
        <p className="text-sm text-[#6B655C]">On t’envoie un lien pour en choisir un nouveau.</p>
      </div>

      {sent ? (
        <div role="status" className="rounded-2xl p-5 bg-white border border-[rgba(60,52,40,0.14)] space-y-2">
          <p className="font-semibold text-sm text-[#2B2A27]">E-mail envoyé à {email.trim()}</p>
          <p className="text-sm text-[#6B655C]">Ouvre-le et clique sur le lien (regarde aussi dans tes spams). Il reste valable 1 heure.</p>
          <Link href="/login" className="inline-block text-sm font-semibold text-[#9D5A14] hover:text-[#7A4410] mt-1">
            Retour à la connexion
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <AuthInput
            id="forgot-email" label="Adresse e-mail" type="email" inputMode="email" value={email} onChange={setEmail}
            onBlur={() => email && setTouched(true)}
            placeholder="jean@exemple.com" autoComplete="email" error={fieldError}
          />
          <AuthError message={error} />
          <AuthButton loading={loading}>Recevoir le lien</AuthButton>
          <p className="text-center text-sm text-[#6B655C]">
            <Link href="/login" className="font-semibold text-[#9D5A14] hover:text-[#7A4410] transition-colors">Retour à la connexion</Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
