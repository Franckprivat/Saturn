'use client';

import type { ChatMessage } from '@/store/chatStore';

/** Message reçu que `userId` n'a pas encore lu (ni système, ni supprimé). */
export function isUnreadFor(m: ChatMessage, userId: string) {
  if (m.sender?.id === userId || m.deletedAt || m.type === 'SYSTEM' || m.pending) return false;
  return !m.readBy?.some((r) => r.userId === userId);
}

/** Barre « Messages non lus » au-dessus du premier message non lu (Slack, Discord). */
export function UnreadDivider({ count }: { count: number }) {
  return (
    <div id="sat-unread-divider" role="separator" aria-label={`${count} messages non lus`}
      className="flex items-center gap-3 my-3 select-none">
      <span className="flex-1 h-px" style={{ background: 'var(--sat-dnd)' }} />
      <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
        style={{ color: '#fff', background: 'var(--sat-dnd)' }}>
        {count > 1 ? `${count} messages non lus` : '1 message non lu'}
      </span>
      <span className="flex-1 h-px" style={{ background: 'var(--sat-dnd)' }} />
    </div>
  );
}

/** Bouton rond pour redescendre au dernier message, avec les nouveaux arrivés. */
export function ScrollToBottomButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Aller au dernier message" title="Aller au dernier message"
      className="absolute right-4 bottom-3 w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition hover:scale-105 z-10"
      style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9l6 6 6-6" />
      </svg>
      {count > 0 && (
        <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center text-white"
          style={{ background: 'var(--sat-accent)' }}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}
