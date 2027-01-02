'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import { Check, Clock, MessageCircle, UserPlus, X } from 'lucide-react';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { apiErrorMessage } from '@/lib/errors';
import { toast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import type { SharedProfile } from '@/lib/profileShare';

/**
 * Page ouverte par un lien ou un QR code de profil : photo, pseudo, bio et
 * « Ajouter en ami ». Visible sans compte ; l'ajout demande d'être connecté.
 */
export default function SharedProfilePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<SharedProfile | null>(null);
  const [error, setError] = useState<{ title: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<SharedProfile>(`/profile-share/${encodeURIComponent(token)}`);
      setProfile(data);
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      setError(status === 410
        ? { title: 'QR code expiré', text: apiErrorMessage(err, 'Demande à ton ami d’afficher un nouveau code.') }
        : { title: 'Lien introuvable', text: apiErrorMessage(err, 'Ce lien de profil n’existe pas ou plus.') });
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    setBusy(true);
    try {
      const { data } = await api.post<{ status: string }>(`/profile-share/${encodeURIComponent(token)}/add`);
      setProfile((p) => (p ? { ...p, relation: data.status === 'ACCEPTED' ? 'friend' : 'pending_sent' } : p));
      toast(data.status === 'ACCEPTED' ? 'Vous êtes maintenant amis' : 'Demande d’ami envoyée', 'success');
    } catch (err) {
      toast(apiErrorMessage(err, 'Ajout impossible'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const message = async () => {
    if (!profile?.id) return;
    setBusy(true);
    try {
      const res = await api.post('/conversations/dm', { userId: profile.id });
      router.push(`/chat?conversationId=${res.data.id}`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Impossible d’ouvrir la discussion'), 'error');
      setBusy(false);
    }
  };

  const redirect = encodeURIComponent(`/u/${token}`);
  const src = profile && !imgFailed ? mediaUrl(profile.image) : undefined;
  const gradient = profile?.avatarColor || 'from-[#9D5A14] to-[#7A4410]';
  const PRIMARY = 'w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[var(--sat-accent)] hover:bg-[var(--sat-accent2)] text-white text-sm font-semibold transition disabled:opacity-60';
  const SECONDARY = 'w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-text)] text-sm font-semibold transition';

  return (
    // Page autonome, par-dessus la navigation de l'appli (aussi pour un visiteur sans compte)
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center px-4 py-10 bg-[var(--sat-void)] text-[var(--sat-text)]">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center justify-center gap-2 mb-6">
          {/* Logo noir, inversé en blanc sur les thèmes sombres */}
          <img src="/saturn-mark.png" alt="" className="h-7 w-auto" style={{ filter: 'invert(calc(1 - var(--logo-invert, 1)))' }} />
          <span className="font-display text-xl font-bold">Saturn</span>
        </Link>

        <div className="rounded-3xl border border-[var(--sat-border-2)] bg-[var(--sat-surface)] px-6 pb-7 pt-0 text-center shadow-[0_12px_40px_rgba(0,0,0,0.08)] mt-20">
          {!profile && !error && (
            <div className="py-16 flex justify-center"><Spinner size={26} /></div>
          )}

          {error && (
            <div className="py-10 space-y-3">
              <div className="w-16 h-16 mx-auto rounded-full flex items-center justify-center bg-red-500/10 text-[#B3261E]">
                {error.title.includes('expiré') ? <Clock size={28} /> : <X size={28} />}
              </div>
              <h1 className="text-xl font-bold">{error.title}</h1>
              <p className="text-sm text-[var(--sat-muted)]">{error.text}</p>
              <Link href="/chat" className={`${SECONDARY} mt-4`}>Aller sur Saturn</Link>
            </div>
          )}

          {profile && (
            <>
              <div className="-mt-14 mb-4 flex justify-center">
                <div className={`avatar ${src ? '' : 'avatar-placeholder'}`}>
                  <div className={`w-28 h-28 rounded-full ring-2 ring-primary ring-offset-4 ring-offset-base-100 flex! items-center justify-center text-5xl font-black text-white ${src ? 'sat-avatar-bg' : `bg-gradient-to-br ${gradient}`}`}>
                    {src ? <img src={src} alt="" className="w-full h-full object-cover" onError={() => setImgFailed(true)} /> : profile.nickname.charAt(0).toUpperCase()}
                  </div>
                </div>
              </div>
              <h1 className="text-2xl font-extrabold break-words">{profile.nickname}</h1>
              {profile.bio && <p className="text-sm text-[var(--sat-muted)] mt-2 break-words">{profile.bio}</p>}

              <div className="mt-6 space-y-2.5">
                {profile.relation === undefined && (
                  <>
                    <p className="text-sm text-[var(--sat-muted)] mb-3">Connecte-toi pour ajouter {profile.nickname} en ami.</p>
                    <Link href={`/login?redirect=${redirect}`} className={PRIMARY}><UserPlus size={18} /> Se connecter et l&apos;ajouter</Link>
                    <Link href="/signup" className={SECONDARY}>Créer un compte Saturn</Link>
                  </>
                )}
                {profile.relation === 'none' && (
                  <button onClick={add} disabled={busy} className={PRIMARY}><UserPlus size={18} /> {busy ? 'Envoi…' : 'Ajouter en ami'}</button>
                )}
                {profile.relation === 'pending_received' && (
                  <button onClick={add} disabled={busy} className={PRIMARY}><Check size={18} /> Accepter sa demande</button>
                )}
                {profile.relation === 'pending_sent' && (
                  <div className={`${SECONDARY} cursor-default`}><Clock size={18} /> Demande envoyée</div>
                )}
                {profile.relation === 'friend' && (
                  <button onClick={message} disabled={busy} className={PRIMARY}><MessageCircle size={18} /> Envoyer un message</button>
                )}
                {profile.relation === 'blocked' && (
                  <p className="text-sm text-[var(--sat-muted)]">Tu as bloqué cette personne. Débloque-la depuis tes amis pour l&apos;ajouter.</p>
                )}
                {profile.relation === 'self' && (
                  <>
                    <p className="text-sm text-[var(--sat-muted)] mb-1">C&apos;est ton profil, tel que les autres le voient.</p>
                    <Link href="/profile" className={SECONDARY}>Retour à mon profil</Link>
                  </>
                )}
                {profile.relation !== undefined && profile.relation !== 'self' && (
                  <Link href="/chat" className="block text-xs font-semibold text-[var(--sat-muted)] hover:text-[var(--sat-text)] pt-2">Retour à Saturn</Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
