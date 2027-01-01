'use client';

import { memo, useState } from 'react';
import { fluentEmojiUrl, splitEmoji, emojiOnlyCount } from '@/lib/emoji/fluent';
import { isPlainText, parseRichText, type RichNode } from '@/lib/richText';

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

/** Un bout de texte avec ses émojis en Fluent (taille du texte autour). */
function EmojiRun({ text, size, jumbo }: { text: string; size?: number; jumbo?: boolean }) {
  const parts = splitEmoji(text);
  if (parts.length === 1 && parts[0].type === 'text') return <>{text}</>;
  return (
    <>
      {parts.map((p, i) =>
        p.type === 'text' ? (
          <span key={i}>{p.text}</span>
        ) : (
          <FluentEmoji key={i} emoji={p.text} size={size} className={jumbo ? 'sat-emoji-jumbo' : undefined} />
        ),
      )}
    </>
  );
}

function RichNodes({ nodes }: { nodes: RichNode[] }) {
  return (
    <>
      {nodes.map((n, i) => {
        switch (n.type) {
          case 'text':
            return <EmojiRun key={i} text={n.text} />;
          case 'link':
            return (
              <a key={i} href={n.href} target="_blank" rel="noopener noreferrer nofollow"
                onClick={(e) => e.stopPropagation()}
                className="underline underline-offset-2 break-all hover:opacity-80" style={{ color: 'inherit' }}>
                {n.text}
              </a>
            );
          case 'mention':
            return <strong key={i} className="font-semibold" style={{ color: 'inherit' }}>{n.text}</strong>;
          case 'code':
            return (
              <code key={i} className="px-1 py-0.5 rounded text-[0.9em]"
                style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', background: 'rgba(127,127,127,0.18)' }}>
                {n.text}
              </code>
            );
          case 'bold':
            return <strong key={i}><RichNodes nodes={n.children} /></strong>;
          case 'italic':
            return <em key={i}><RichNodes nodes={n.children} /></em>;
          case 'strike':
            return <s key={i}><RichNodes nodes={n.children} /></s>;
        }
      })}
    </>
  );
}

/**
 * Texte d'un message avec ses émojis en Fluent, ses liens cliquables et sa
 * mise en forme (*gras*, _italique_, ~barré~, `code`). Un message fait
 * seulement d'un à trois émojis est affiché en grand, comme sur les
 * messageries mobiles.
 */
export const EmojiText = memo(function EmojiText({ text, jumbo = true }: { text: string; jumbo?: boolean }) {
  const only = jumbo ? emojiOnlyCount(text) : 0;
  if (only) {
    const size = only === 1 ? 48 : only === 2 ? 40 : 34;
    return <EmojiRun text={text} size={size} jumbo />;
  }
  const nodes = parseRichText(text);
  if (isPlainText(nodes)) return <EmojiRun text={text} />;
  return <RichNodes nodes={nodes} />;
});
