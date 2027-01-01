'use client';

import { useState } from 'react';
import { Hash, Megaphone, Trash2, Volume2 } from 'lucide-react';
import type { Channel, ChannelCategory } from '@/store/communityStore';
import { Dialog, INPUT_CLASS, cn } from './CommunityUI';
import './community-motion.css';

export interface ChannelDraft {
  name: string;
  type: 'TEXT' | 'VOICE';
  topic: string;
  announcement: boolean;
  categoryId: string | null;
}

/** Création ou modification d'un salon : type, nom, sujet, mode annonces, catégorie. */
export function ChannelDialog({ channel, categoryId, categories, onClose, onSubmit, onDelete }: {
  channel?: Channel;
  categoryId?: string | null;
  categories: ChannelCategory[];
  onClose: () => void;
  onSubmit: (draft: ChannelDraft) => Promise<void> | void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState<ChannelDraft>({
    name: channel?.name ?? '',
    type: channel?.type ?? 'TEXT',
    topic: channel?.topic ?? '',
    announcement: channel?.announcement ?? false,
    categoryId: channel ? channel.categoryId : (categoryId ?? null),
  });
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<ChannelDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const submit = async () => {
    if (!draft.name.trim() || busy) return;
    setBusy(true);
    try { await onSubmit({ ...draft, name: draft.name.trim(), topic: draft.topic.trim() }); } finally { setBusy(false); }
  };

  return (
    <Dialog title={channel ? `Modifier #${channel.name}` : 'Nouveau salon'} onClose={onClose} width="max-w-md">
      {!channel && (
        <div className="grid grid-cols-2 gap-3 mb-5">
          {([['TEXT', 'Écrit', Hash], ['VOICE', 'Vocal', Volume2]] as const).map(([t, label, Icon]) => (
            <button key={t} onClick={() => set({ type: t, announcement: t === 'VOICE' ? false : draft.announcement })}
              className={cn('sat-c-press flex flex-col items-center gap-2 py-4 rounded-2xl border-2 transition',
                draft.type === t ? 'border-[var(--sat-accent)] bg-[var(--sat-active)] text-[var(--sat-accent)]' : 'border-[var(--sat-border)] text-[var(--sat-muted)] hover:bg-[var(--sat-hover)]')}>
              <Icon size={22} />
              <span className="text-sm font-bold">{label}</span>
            </button>
          ))}
        </div>
      )}

      <label className="block mb-2 text-sm font-semibold text-[var(--sat-text)]">Nom</label>
      <input autoFocus value={draft.name} maxLength={100} onChange={(e) => set({ name: e.target.value })}
        onKeyDown={(e) => { if (e.key === 'Enter') void submit(); }}
        placeholder={draft.type === 'TEXT' ? 'ex. entraide' : 'ex. Salon détente'} className={INPUT_CLASS} />

      {draft.type === 'TEXT' && (
        <>
          <label className="block mt-5 mb-2 text-sm font-semibold text-[var(--sat-text)]">Sujet <span className="font-normal text-[var(--sat-faint)]">(facultatif)</span></label>
          <input value={draft.topic} maxLength={200} onChange={(e) => set({ topic: e.target.value })}
            placeholder="À quoi sert ce salon ?" className={INPUT_CLASS} />

          <button onClick={() => set({ announcement: !draft.announcement })}
            className="sat-c-press mt-5 w-full flex items-center gap-4 px-4 py-4 rounded-2xl border border-[var(--sat-border)] text-left hover:bg-[var(--sat-hover)]">
            <span className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--sat-active)] text-[var(--sat-accent)] flex-shrink-0"><Megaphone size={19} /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-[var(--sat-text)]">Salon d’annonces</span>
              <span className="block text-xs text-[var(--sat-muted)]">Seule l’équipe peut y écrire, tout le monde lit</span>
            </span>
            <span role="switch" aria-checked={draft.announcement} className="sat-c-switch" />
          </button>
        </>
      )}

      {categories.length > 0 && (
        <>
          <label className="block mt-5 mb-2 text-sm font-semibold text-[var(--sat-text)]">Catégorie</label>
          <select value={draft.categoryId ?? ''} onChange={(e) => set({ categoryId: e.target.value || null })} className={INPUT_CLASS}>
            <option value="">Sans catégorie</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </>
      )}

      <div className="flex items-center gap-3 mt-6">
        {onDelete && (
          <button onClick={onDelete} aria-label="Supprimer le salon" title="Supprimer le salon"
            className="sat-c-press w-12 h-12 rounded-full flex items-center justify-center bg-[rgba(239,68,68,0.10)] text-[#DC2626] hover:bg-[rgba(239,68,68,0.16)]">
            <Trash2 size={18} />
          </button>
        )}
        <button onClick={onClose} className="sat-c-press flex-1 py-3 rounded-full text-sm font-bold bg-[var(--sat-hover)] text-[var(--sat-text)]">Annuler</button>
        <button onClick={submit} disabled={!draft.name.trim() || busy}
          className="sat-c-press flex-1 py-3 rounded-full text-sm font-bold text-white bg-[var(--sat-accent)] disabled:opacity-40">
          {channel ? 'Enregistrer' : 'Créer'}
        </button>
      </div>
    </Dialog>
  );
}
