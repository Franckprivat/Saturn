'use client';

import { useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage, PollData } from '@/store/chatStore';
import { CheckIcon } from '@/components/ui/Icons';

interface Props {
  msg: ChatMessage;
  socket: Socket | null;
  currentUserId?: string;
  /** Nom à afficher pour un votant. */
  nameOf: (userId: string) => string;
}

export function pollOf(msg: ChatMessage): PollData | null {
  const poll = (msg.metadata as { poll?: PollData } | null | undefined)?.poll;
  return poll && Array.isArray(poll.options) ? poll : null;
}

/**
 * Sondage dans une discussion (comme WhatsApp ou Telegram) : un clic sur une
 * option vote (ou retire son vote), les barres montrent la part de votants.
 */
export function PollCard({ msg, socket, currentUserId, nameOf }: Props) {
  const poll = pollOf(msg);
  const [showVoters, setShowVoters] = useState(false);
  if (!poll) return null;

  const votes = msg.pollVotes ?? [];
  const voters = new Set(votes.map((v) => v.userId));
  const mine = new Set(votes.filter((v) => v.userId === currentUserId).map((v) => v.optionId));
  const countOf = (id: string) => votes.filter((v) => v.optionId === id).length;
  const max = Math.max(0, ...poll.options.map((o) => countOf(o.id)));

  const vote = (optionId: string) => {
    if (!socket) return;
    let next: string[];
    if (poll.multiple) next = mine.has(optionId) ? [...mine].filter((id) => id !== optionId) : [...mine, optionId];
    else next = mine.has(optionId) ? [] : [optionId];
    socket.emit('vote_poll', { messageId: msg.id, optionIds: next });
  };

  return (
    <div className="rounded-2xl px-4 py-3 w-[min(320px,72vw)] shadow-sm"
      style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }}
      onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--sat-accent)' }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
        Sondage
      </div>
      <p className="font-bold text-[15px] leading-snug break-words">{poll.question}</p>
      <p className="text-[11px] mt-0.5 mb-2" style={{ color: 'var(--sat-faint)' }}>
        {poll.multiple ? 'Choisis une ou plusieurs options' : 'Choisis une option'}
      </p>

      <div className="space-y-2">
        {poll.options.map((o) => {
          const count = countOf(o.id);
          const pct = voters.size ? Math.round((count / voters.size) * 100) : 0;
          const chosen = mine.has(o.id);
          const leading = count > 0 && count === max;
          return (
            <div key={o.id}>
              <button type="button" onClick={() => vote(o.id)} aria-pressed={chosen}
                className="w-full text-left group">
                <span className="flex items-center gap-2.5">
                  <span className={`flex-shrink-0 w-[18px] h-[18px] flex items-center justify-center transition ${poll.multiple ? 'rounded-md' : 'rounded-full'}`}
                    style={{
                      border: chosen ? 'none' : '2px solid var(--sat-border-2)',
                      background: chosen ? 'var(--sat-accent)' : 'transparent',
                      color: '#fff',
                    }}>
                    {chosen && <CheckIcon size={12} />}
                  </span>
                  <span className="flex-1 min-w-0 text-sm break-words group-hover:opacity-80">{o.text}</span>
                  <span className="text-xs font-semibold tabular-nums" style={{ color: leading ? 'var(--sat-accent)' : 'var(--sat-muted)' }}>{count}</span>
                </span>
                <span className="block h-1.5 mt-1.5 ml-[28px] rounded-full overflow-hidden" style={{ background: 'var(--sat-hover)' }}>
                  <span className="block h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, background: leading ? 'var(--sat-accent)' : 'var(--sat-faint)' }} />
                </span>
              </button>
              {showVoters && count > 0 && (
                <p className="ml-[28px] mt-1 text-[11px]" style={{ color: 'var(--sat-muted)' }}>
                  {votes.filter((v) => v.optionId === o.id).map((v) => (v.userId === currentUserId ? 'Vous' : nameOf(v.userId))).join(', ')}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between mt-3 pt-2 text-xs" style={{ borderTop: '1px solid var(--sat-border)', color: 'var(--sat-muted)' }}>
        <span>{voters.size === 0 ? 'Aucun vote' : voters.size === 1 ? '1 votant' : `${voters.size} votants`}</span>
        {voters.size > 0 && (
          <button type="button" onClick={() => setShowVoters((v) => !v)} className="font-semibold hover:underline" style={{ color: 'var(--sat-accent)' }}>
            {showVoters ? 'Masquer les votes' : 'Voir les votes'}
          </button>
        )}
      </div>
    </div>
  );
}
