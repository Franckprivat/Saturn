import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Texte enrichi très simple pour les contenus éditoriaux (blog, aide) :
 * « **gras** » et « [texte](/chemin) ». Un lien interne passe par next/link ;
 * un lien https:// s'ouvre dans un nouvel onglet.
 */
const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;

export function RichText({ text, linkClassName = 'font-semibold text-[#9D5A14] underline underline-offset-4 decoration-[#9D5A14]/40 hover:decoration-[#9D5A14]' }: { text: string; linkClassName?: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    const token = m[0];
    if (token.startsWith('**')) {
      parts.push(<strong key={at} className="font-semibold text-[#2B2A27]">{token.slice(2, -2)}</strong>);
    } else {
      const label = token.slice(1, token.indexOf(']'));
      const href = token.slice(token.indexOf('](') + 2, -1);
      parts.push(
        /^https:\/\//.test(href)
          ? <a key={at} href={href} target="_blank" rel="noopener noreferrer" className={linkClassName}>{label}</a>
          : <Link key={at} href={href} className={linkClassName}>{label}</Link>,
      );
    }
    last = at + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** Même texte sans balisage (descriptions, données structurées) */
export const plainText = (text: string) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
