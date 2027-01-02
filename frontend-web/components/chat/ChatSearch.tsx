'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { ChatMessage } from '@/store/chatStore';
import { CloseIcon, SearchIcon } from '@/components/ui/Icons';
import { Spinner } from '@/components/ui/Spinner';

interface Props {
  conversationId: string;
  onJump: (message: ChatMessage) => void;
  onClose: () => void;
}

function formatResultDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'short', ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}),
  });
}

/** Met en valeur les passages qui correspondent à la recherche. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  // Extrait centré sur la première occurrence, pour les longs messages
  const first = lower.indexOf(q);
  const start = first > 40 ? first - 30 : 0;
  const shown = (start ? '…' : '') + text.slice(start);
  const shownLower = shown.toLowerCase();
  const out: React.ReactNode[] = [];
  let i = 0;
  while (i < shown.length) {
    const at = shownLower.indexOf(q, i);
    if (at < 0) { out.push(shown.slice(i)); break; }
    if (at > i) out.push(shown.slice(i, at));
    out.push(
      <mark key={at} className="rounded px-0.5" style={{ background: 'var(--sat-accent)', color: '#fff' }}>
        {shown.slice(at, at + q.length)}
      </mark>,
    );
    i = at + q.length;
  }
  return <>{out}</>;
}

/**
 * Recherche dans la discussion ouverte (bandeau sous l'en-tête, façon
 * WhatsApp/Telegram). Un clic sur un résultat fait défiler jusqu'au message.
 */
export function ChatSearch({ conversationId, onJump, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ChatMessage[] | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults(null); setLoading(false); return; }
    setLoading(true);
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await api.get(`/conversations/${conversationId}/messages/search`, { params: { q } });
        if (!cancelled) setResults(res.data ?? []);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query, conversationId]);

  return (
    <div className="relative flex-shrink-0 z-20" style={{ borderBottom: '1px solid var(--sat-border)', background: 'var(--sat-main)' }}>
      <div className="flex items-center gap-2 px-3 md:px-4 py-2">
        <span style={{ color: 'var(--sat-faint)' }}><SearchIcon size={16} /></span>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'Enter' && results?.[0]) onJump(results[0]);
          }}
          placeholder="Rechercher dans la discussion"
          aria-label="Rechercher dans la discussion"
          className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none"
          style={{ color: 'var(--sat-text)', outline: 'none', boxShadow: 'none', border: 'none' }}
        />
        {loading && <Spinner size={14} />}
        <button onClick={onClose} aria-label="Fermer la recherche" title="Fermer"
          className="w-7 h-7 rounded flex items-center justify-center" style={{ color: 'var(--sat-muted)' }}>
          <CloseIcon size={16} />
        </button>
      </div>

      {results && (
        <div className="absolute left-0 right-0 top-full max-h-[50vh] overflow-y-auto shadow-lg"
          style={{ background: 'var(--sat-main)', borderBottom: '1px solid var(--sat-border)' }}>
          {results.length === 0 ? (
            <p className="px-4 py-4 text-sm text-center" style={{ color: 'var(--sat-muted)' }}>
              Aucun message trouvé
            </p>
          ) : (
            <>
              <p className="px-4 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--sat-faint)' }}>
                {results.length >= 30 ? '30 résultats les plus récents' : `${results.length} résultat${results.length > 1 ? 's' : ''}`}
              </p>
              {results.map((m) => (
                <button key={m.id} onClick={() => onJump(m)}
                  className="w-full text-left px-4 py-2 flex flex-col gap-0.5 transition"
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--sat-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                  <span className="flex items-center justify-between gap-2 text-xs">
                    <strong className="truncate" style={{ color: 'var(--sat-text)' }}>
                      {m.sender?.nickname || m.sender?.email?.split('@')[0] || '?'}
                    </strong>
                    <span className="flex-shrink-0" style={{ color: 'var(--sat-faint)' }}>{formatResultDate(m.createdAt)}</span>
                  </span>
                  <span className="text-sm line-clamp-2 break-words" style={{ color: 'var(--sat-muted)' }}>
                    <Highlight text={m.content} query={query} />
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
