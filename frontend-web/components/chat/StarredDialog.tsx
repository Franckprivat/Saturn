'use client';

import { useEffect, useState } from 'react';
import type { ChatMessage } from '@/store/chatStore';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { CloseIcon, StarIcon } from '@/components/ui/Icons';
import { Spinner } from '@/components/ui/Spinner';
import { messageSummary } from './ForwardDialog';

interface Props {
  conversationId: string;
  aliasMap: Record<string, string>;
  onUnstar: (messageId: string) => void;
  onClose: () => void;
}

/** Messages importants (étoile) de la discussion ouverte. */
export function StarredDialog({ conversationId, aliasMap, onUnstar, onClose }: Props) {
  const [list, setList] = useState<ChatMessage[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<{ message: ChatMessage }[]>('/starred', { params: { conversationId } })
      .then((r) => setList(r.data.map((s) => s.message)))
      .catch((err) => setError(apiErrorMessage(err, 'Chargement impossible')));
  }, [conversationId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Messages importants"
      className="modal modal-open fixed inset-0 z-[9998] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}>
      <div className="modal-box w-full max-w-md rounded-2xl p-0 shadow-2xl flex flex-col max-h-[80vh]"
        style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: '1px solid var(--sat-border)' }}>
          <StarIcon size={16} style={{ color: 'var(--sat-accent)', fill: 'var(--sat-accent)' }} />
          <p className="flex-1 text-sm font-bold" style={{ color: 'var(--sat-text)' }}>Messages importants</p>
          <button aria-label="Fermer" onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ color: 'var(--sat-muted)' }}>
            <CloseIcon size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[140px]">
          {error ? (
            <p className="text-center text-xs py-8" style={{ color: '#B3261E' }}>{error}</p>
          ) : !list ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : list.length === 0 ? (
            <div className="text-center py-8 px-4">
              <p className="text-sm font-semibold" style={{ color: 'var(--sat-text)' }}>Aucun message important</p>
              <p className="text-xs mt-1" style={{ color: 'var(--sat-muted)' }}>
                Ouvre le menu d&apos;un message et choisis « Marquer comme important » pour le retrouver ici.
              </p>
            </div>
          ) : list.map((m) => (
            <div key={m.id} className="rounded-xl px-3 py-2.5"
              style={{ background: 'var(--sat-main)', border: '1px solid var(--sat-border-2)' }}>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="flex-1 min-w-0 truncate text-xs font-bold" style={{ color: 'var(--sat-accent)' }}>
                  {aliasMap[m.sender?.id] || m.sender?.nickname || '?'}
                </span>
                <span className="text-[10px]" style={{ color: 'var(--sat-faint)' }}>
                  {new Date(m.createdAt).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </span>
                <button title="Retirer des messages importants" aria-label="Retirer des messages importants"
                  onClick={() => { onUnstar(m.id); setList((l) => l?.filter((x) => x.id !== m.id) ?? null); }}
                  className="w-6 h-6 rounded flex items-center justify-center">
                  <StarIcon size={13} style={{ color: 'var(--sat-accent)', fill: 'var(--sat-accent)' }} />
                </button>
              </div>
              <p className="text-sm break-words whitespace-pre-wrap" style={{ color: 'var(--sat-text)' }}>{messageSummary(m)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
