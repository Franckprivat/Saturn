'use client';

import { memo, useState } from 'react';
import { fluentEmojiUrl, splitEmoji, emojiOnlyCount } from '@/lib/emoji/fluent';

interface FluentEmojiProps {
  emoji: string;
  /** Taille en pixels ; par défaut, celle du texte autour (1.25em). */
  size?: number;
  className?: string;
}

/**
 * Un émoji dessiné avec Fluent Emoji. L'image n'est chargée que lorsqu'elle
 * approche de l'écran ; sans image (ou si elle ne charge pas), l'émoji du
 * système reste affiché.
 */
export const FluentEmoji = memo(function FluentEmoji({ emoji, size, className }: FluentEmojiProps) {
  const [failed, setFailed] = useState(false);
  const url = fluentEmojiUrl(emoji);
  const dim = size ? `${size}px` : '1.25em';
  if (!url || failed) {
    return (
      <span className={className} style={{ fontSize: size ? size * 0.85 : undefined, lineHeight: 1 }}>
        {emoji}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- petites images d'un CDN, sans optimisation Next
    <img
      src={url}
      alt={emoji}
      draggable={false}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
      style={{ width: dim, height: dim, display: 'inline-block', verticalAlign: '-0.3em', objectFit: 'contain' }}
    />
  );
});

/**
 * Texte d'un message avec ses émojis en Fluent. Un message fait seulement
 * d'un à trois émojis est affiché en grand, comme sur les messageries mobiles.
 */
export const EmojiText = memo(function EmojiText({ text, jumbo = true }: { text: string; jumbo?: boolean }) {
  const only = jumbo ? emojiOnlyCount(text) : 0;
  const parts = splitEmoji(text);
  if (parts.length === 1 && parts[0].type === 'text') return <>{text}</>;
  const size = only === 1 ? 48 : only === 2 ? 40 : only === 3 ? 34 : undefined;
  return (
    <>
      {parts.map((p, i) =>
        p.type === 'text' ? (
          <span key={i}>{p.text}</span>
        ) : (
          <FluentEmoji key={i} emoji={p.text} size={size} className={only ? 'sat-emoji-jumbo' : undefined} />
        ),
      )}
    </>
  );
});
