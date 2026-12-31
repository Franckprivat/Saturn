/**
 * Émojis Fluent (Microsoft, licence MIT) : mêmes dessins 3D sur tous les
 * appareils, au lieu des émojis du système.
 *
 * Les images sont servies par Saturn lui-même, sous <serveur>/emoji/ (le site
 * les copie dans public/emoji/, Nginx les sert avec le site) : aucun service
 * extérieur ne reçoit l'adresse des utilisateurs. EXPO_PUBLIC_EMOJI_URL peut
 * désigner un autre emplacement, par exemple http://<ip>:3000/emoji quand le
 * site tourne en local sans Nginx. Un émoji sans image, ou dont l'image ne
 * charge pas, reste affiché avec l'émoji du système.
 *
 * frontend-web/lib/emoji/fluent.ts est le même fichier, à l'adresse des
 * images près.
 */
import { SERVER_URL } from '@/lib/config';
import { FLUENT_FILES } from './fluent-files';

const BASE_URL = (process.env.EXPO_PUBLIC_EMOJI_URL || `${SERVER_URL}/emoji`).replace(/\/+$/, '');

/** Clé d'un émoji : points de code en hexadécimal, sans le sélecteur FE0F. */
function keyOf(emoji: string): string {
  const parts: string[] = [];
  for (const ch of emoji) {
    const cp = ch.codePointAt(0)!;
    if (cp !== 0xfe0f) parts.push(cp.toString(16));
  }
  return parts.join('-');
}

let files: Map<string, string> | null = null;
function fileFor(emoji: string): string | undefined {
  if (!files) {
    files = new Map();
    for (const f of FLUENT_FILES.split(' ')) {
      const key = f.split('-').map((h) => parseInt(h, 16)).filter((cp) => cp !== 0xfe0f).map((cp) => cp.toString(16)).join('-');
      files.set(key, f);
    }
  }
  return files.get(keyOf(emoji));
}

/** Adresse de l'image Fluent d'un émoji, ou null s'il n'en a pas. */
export function fluentEmojiUrl(emoji: string): string | null {
  const f = fileFor(emoji);
  return f ? `${BASE_URL}/${f}.webp` : null;
}

// Une séquence d'émoji : drapeau (deux lettres régionales), touche (1️⃣),
// ou pictogramme avec teinte de peau, sous-drapeau et liaisons ZWJ (👩‍💻).
let emojiRe: RegExp | null | undefined;
function emojiRegex(): RegExp | null {
  if (emojiRe === undefined) {
    try {
      const pict = '\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})*';
      emojiRe = new RegExp(
        `\\p{Regional_Indicator}{2}|[#*0-9]\\uFE0F?\\u20E3|${pict}(?:[\\u{E0020}-\\u{E007E}]+\\u{E007F})?(?:\\u200D${pict})*`,
        'gu',
      );
    } catch {
      emojiRe = null; // moteur sans \p{…} : on garde les émojis du système
    }
  }
  return emojiRe;
}

export type EmojiPart = { type: 'text'; text: string } | { type: 'emoji'; text: string; url: string };

/** Découpe un texte en morceaux de texte et en émojis qui ont une image Fluent. */
export function splitEmoji(text: string): EmojiPart[] {
  const re = emojiRegex();
  if (!re || !text) return [{ type: 'text', text }];
  const parts: EmojiPart[] = [];
  let last = 0;
  let buf = '';
  re.lastIndex = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const url = fluentEmojiUrl(m[0]);
    if (!url) continue;
    buf += text.slice(last, m.index);
    if (buf) parts.push({ type: 'text', text: buf });
    buf = '';
    parts.push({ type: 'emoji', text: m[0], url });
    last = m.index + m[0].length;
  }
  buf += text.slice(last);
  if (buf) parts.push({ type: 'text', text: buf });
  return parts;
}

/** Nombre d'émojis si le texte n'est fait que de 1 à 3 émojis Fluent, sinon 0. */
export function emojiOnlyCount(text: string | null | undefined): number {
  if (!text || text.length > 40) return 0;
  const parts = splitEmoji(text);
  let n = 0;
  for (const p of parts) {
    if (p.type === 'emoji') n++;
    else if (p.text.trim()) return 0;
  }
  return n <= 3 ? n : 0;
}

/** Texte de recherche : minuscules, sans accents (« cœur » → « coeur »). */
export function normalizeSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ajoute un émoji en tête de la liste des récents (sans doublon). */
export function pushRecent(list: string[], emoji: string, max = 32): string[] {
  return [emoji, ...list.filter((e) => e !== emoji)].slice(0, max);
}
