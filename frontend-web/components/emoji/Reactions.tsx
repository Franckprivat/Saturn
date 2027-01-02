'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Plus } from 'lucide-react';
import { FluentEmoji } from '@/components/emoji/FluentEmoji';
import { QUICK_REACTIONS } from '@/components/chat/utils';
import { addRecentEmoji } from '@/lib/emoji/recents';

// Le catalogue complet n'est chargé qu'à l'ouverture du sélecteur
const EmojiPicker = dynamic(() => import('@/components/emoji/EmojiPicker').then((m) => m.EmojiPicker), { ssr: false });

/**
 * Barre de réactions rapides en Fluent, avec un « + » qui ouvre le sélecteur
 * complet (recherche, récents) pour réagir avec n'importe quel émoji.
 */
export function QuickReactionBar({ onPick, className, style }: {
  onPick: (emoji: string) => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [full, setFull] = useState(false);
  return (
    <>
      <div className={className} style={style} onClick={(e) => e.stopPropagation()}>
        {QUICK_REACTIONS.map((e) => (
          <button key={e} type="button" aria-label={`Réagir ${e}`}
            onClick={() => { addRecentEmoji(e); onPick(e); }}
            className="sat-emoji-cell w-8 h-8 rounded-lg flex items-center justify-center">
            <FluentEmoji emoji={e} size={24} />
          </button>
        ))}
        <button type="button" aria-label="Autres réactions" title="Autres réactions"
          onClick={() => setFull(true)}
          className="sat-emoji-cell w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ color: 'var(--sat-muted)', background: 'var(--sat-hover)' }}>
          <Plus size={16} />
        </button>
      </div>
      {full && <EmojiPicker placement="center" onSelect={onPick} onClose={() => setFull(false)} />}
    </>
  );
}

/** Pastille d'une réaction sous un message ; elle « saute » quand le compte change. */
export function ReactionChip({ emoji, count, mine, title, onClick }: {
  emoji: string; count: number; mine: boolean; title?: string; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} title={title}
      className="sat-reaction-chip flex items-center gap-1 pl-1.5 pr-2 py-0.5 rounded-full text-xs"
      style={{
        background: mine ? 'var(--sat-accent-glow)' : 'var(--sat-hover)',
        border: `1px solid ${mine ? 'var(--sat-accent)' : 'var(--sat-border)'}`,
      }}>
      <span key={count} className="sat-reaction-pop"><FluentEmoji emoji={emoji} size={18} /></span>
      <span style={{ color: mine ? 'var(--sat-accent)' : 'var(--sat-muted)', fontWeight: 600 }}>{count}</span>
    </button>
  );
}
