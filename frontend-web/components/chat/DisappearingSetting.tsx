'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { toast } from '@/components/ui/Toast';
import { useChatStore } from '@/store/chatStore';
import { TimerIcon } from '@/components/ui/Icons';

export const DISAPPEARING_OPTIONS = [
  { seconds: 0, label: 'Désactivés' },
  { seconds: 86_400, label: '24 heures' },
  { seconds: 604_800, label: '7 jours' },
  { seconds: 7_776_000, label: '90 jours' },
];

export function disappearingShort(seconds?: number | null) {
  if (!seconds) return null;
  return seconds === 86_400 ? '24 h' : seconds === 604_800 ? '7 j' : seconds === 7_776_000 ? '90 j' : `${Math.round(seconds / 3600)} h`;
}

/**
 * Messages éphémères (comme WhatsApp et Signal) : les nouveaux messages de la
 * discussion s'effacent pour tout le monde après la durée choisie.
 */
export function DisappearingSetting({ conversationId }: { conversationId: string }) {
  const current = useChatStore((s) => s.conversations.find((c) => c.id === conversationId)?.disappearingSeconds ?? 0);
  const [saving, setSaving] = useState(false);

  const choose = async (seconds: number) => {
    if (seconds === current || saving) return;
    setSaving(true);
    try {
      await api.patch(`/conversations/${conversationId}/disappearing`, { seconds });
      useChatStore.getState().patchConversation(conversationId, { disappearingSeconds: seconds || null });
    } catch (err) {
      toast(apiErrorMessage(err, 'Réglage impossible'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1.5" style={{ color: 'var(--sat-muted)' }}>
        <TimerIcon size={12} /> Messages éphémères
      </p>
      <p className="text-[11px] mb-2" style={{ color: 'var(--sat-faint)' }}>
        Les nouveaux messages disparaissent pour tout le monde après la durée choisie.
      </p>
      <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Durée des messages éphémères">
        {DISAPPEARING_OPTIONS.map((o) => {
          const active = (current || 0) === o.seconds;
          return (
            <button key={o.seconds} role="radio" aria-checked={active} disabled={saving} onClick={() => void choose(o.seconds)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-60"
              style={{
                background: active ? 'var(--sat-accent)' : 'var(--sat-surface)',
                color: active ? '#fff' : 'var(--sat-text)',
                border: `1px solid ${active ? 'var(--sat-accent)' : 'var(--sat-border-2)'}`,
              }}>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
