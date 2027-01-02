'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authClient } from '@/lib/auth-client';
import { AuthLayout, AuthInput, AuthButton, AuthError } from '@/components/auth/AuthLayout';
import { PasswordRules } from '@/components/auth/PasswordRules';
import { passwordProblem } from '@/lib/credential-rules';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const passwordError = submitted ? passwordProblem(password) ?? '' : '';
  const confirmError = !confirm
    ? (submitted ? 'Retape ton nouveau mot de passe pour le confirmer.' : '')
    : confirm !== password
      ? 'Les deux mots de passe sont différents : vérifie les majuscules et les symboles.'
      : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (passwordProblem(password)) { document.getElementById('reset-password')?.focus(); return; }
    if (!confirm || confirm !== password) { document.getElementById('reset-confirm')?.focus(); return; }
    setLoading(true);
    setError('');
    try {
      const { error: authError } = await authClient.resetPassword({ newPassword: password, token });
      if (authError) throw new Error(authError.message);
      setDone(true);
      setTimeout(() => router.push('/login'), 3000);
    } catch {
      setError('Ce lien a expiré ou a déjà servi. Demande un nouveau lien depuis « Mot de passe oublié ».');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div role="alert" className="rounded-2xl p-5 bg-white border border-[rgba(60,52,40,0.14)] space-y-2">
        <p className="font-semibold text-sm text-[#B3261E]">Ce lien ne fonctionne pas</p>
        <p className="text-sm text-[#6B655C]">Il est incomplet ou a expiré. Demande un nouveau lien : il arrive en quelques secondes.</p>
        <Link href="/forgot-password" className="inline-block text-sm font-semibold text-[#9D5A14] hover:text-[#7A4410] mt-1">
          Demander un nouveau lien
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div role="status" className="rounded-2xl p-5 bg-white border border-[rgba(60,52,40,0.14)] space-y-2">
        <p className="font-semibold text-sm text-[#2B2A27]">Mot de passe mis à jour</p>
        <p className="text-sm text-[#6B655C]">Tu vas être redirigé vers la connexion dans 3 secondes.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <AuthInput
          id="reset-password" label="Nouveau mot de passe" type="password" value={password} onChange={setPassword}
          placeholder="10 caractères minimum" autoComplete="new-password" error={passwordError}
        />
        {/* Règles cochées pendant la saisie */}
        <PasswordRules password={password} />
      </div>
      <AuthInput
        id="reset-confirm" label="Confirmer" type="password" value={confirm} onChange={setConfirm}
        placeholder="Retape le mot de passe" autoComplete="new-password" error={confirmError}
      />
      <AuthError message={error} />
      <AuthButton loading={loading}>Enregistrer</AuthButton>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout tagline={['Un nouveau départ,', 'en toute sécurité.']}>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-[#2B2A27] mb-1">Nouveau mot de passe</h1>
        <p className="text-sm text-[#6B655C]">Choisis un mot de passe que tu n’utilises nulle part ailleurs.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-[#6B655C]">Chargement…</p>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
