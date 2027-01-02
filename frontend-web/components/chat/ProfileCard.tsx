'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, UserRound } from 'lucide-react';
import type { ChatMessage } from '@/store/chatStore';
import { Avatar } from '@/components/ui/Avatar';
import { api } from '@/lib/api';
import { toast } from '@/components/ui/Toast';
import { apiErrorMessage } from '@/lib/errors';

interface ProfileMeta {
  userId: string;
  nickname: string;
  image?: string | null;
  avatarColor?: string | null;
  bio?: string | null;
  token: string;
}

/** Carte de contact envoyée dans une discussion (« Envoyer mon profil »). */
export function ProfileCard({ msg, mine }: { msg: ChatMessage; mine: boolean }) {
  const router = useRouter();
  const meta = msg.metadata as ProfileMeta | null;
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');

  if (!meta?.token) {
    return <div className="px-3.5 py-2 text-sm rounded-2xl bg-[var(--sat-surface)] text-[var(--sat-text)]">{msg.content}</div>;
  }

  const add = async () => {
    setState('busy');
    try {
      const { data } = await api.post<{ status: string }>(`/profile-share/${meta.token}/add`);
      setState('sent');
      toast(data.status === 'ACCEPTED' ? 'Vous êtes maintenant amis' : 'Demande d’ami envoyée', 'success');
    } catch (err) {
      setState('idle');
      toast(apiErrorMessage(err, 'Ajout impossible'), 'error');
    }
  };

  return (
    <div className="w-64 max-w-[70vw] rounded-2xl overflow-hidden bg-[var(--sat-surface)] border border-[var(--sat-border-2)] shadow-sm" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-3 px-4 pt-4">
        <Avatar user={meta} size="lg" className="text-white" />
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--sat-faint)]">Contact Saturn</p>
          <p className="font-bold text-[15px] truncate text-[var(--sat-text)]">{meta.nickname}</p>
          {meta.bio && <p className="text-xs truncate text-[var(--sat-muted)]">{meta.bio}</p>}
        </div>
      </div>
      <div className="flex gap-2 p-3 mt-1">
        <button
          onClick={() => router.push(`/u/${meta.token}`)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-text)] transition"
        >
          <UserRound size={14} /> Voir
        </button>
        {!mine && (
          <button
            onClick={add}
            disabled={state !== 'idle'}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-[var(--sat-accent)] hover:opacity-90 text-white transition disabled:opacity-60"
          >
            <UserPlus size={14} /> {state === 'sent' ? 'Envoyée' : state === 'busy' ? '…' : 'Ajouter'}
          </button>
        )}
      </div>
    </div>
  );
}
