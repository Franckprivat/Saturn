/**
 * Mise en forme d'un message, façon WhatsApp :
 *   *gras*  _italique_  ~barré~  `code`
 * plus les liens cliquables (http, https, www.) et les @mentions.
 *
 * Le texte est découpé en nœuds ; l'affichage (site ou appli) les dessine.
 * Aucun HTML n'est produit ici : rien à échapper, pas d'injection possible.
 *
 * Ce fichier existe en double dans frontend-mobile/lib/rich-text.ts :
 * garder les deux copies identiques (hors ce commentaire).
 */

export type RichNode =
  | { type: 'text'; text: string }
  | { type: 'link'; text: string; href: string }
  | { type: 'mention'; text: string }
  | { type: 'code'; text: string }
  | { type: 'bold' | 'italic' | 'strike'; children: RichNode[] };

// Lien : commence par http(s):// ou www., sans la ponctuation finale
// (« voir https://saturn.app. » ne garde pas le point).
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,:;'!?)\]}»]/gi;
const CODE_RE = /`([^`\n]+)`/g;
const MENTION_RE = /(^|[\s(])(@[\w.-]{2,32})/g;

// Délimiteurs de style : ouverts en début de texte ou après un espace ou une
// ponctuation, refermés avant un espace, une ponctuation ou la fin. Ainsi
// « 2*3*4 » ou « nom_de_fichier » restent tels quels.
const EDGE = `\\s.,!?;:()\\[\\]{}"'«»\\-`;
const STYLE_RE = new RegExp(`(^|[${EDGE}])([*_~])(\\S(?:[^\\n]*?\\S)?)\\2(?=$|[${EDGE}])`);
const STYLE_OF = { '*': 'bold', _: 'italic', '~': 'strike' } as const;

function pushText(out: RichNode[], text: string) {
  if (!text) return;
  const last = out[out.length - 1];
  if (last?.type === 'text') last.text += text;
  else out.push({ type: 'text', text });
}

function splitBy(
  text: string,
  re: RegExp,
  onMatch: (m: RegExpExecArray, out: RichNode[]) => void,
  onText: (t: string, out: RichNode[]) => void,
): RichNode[] {
  const out: RichNode[] = [];
  re.lastIndex = 0;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    onText(text.slice(last, m.index), out);
    onMatch(m, out);
    last = m.index + m[0].length;
  }
  onText(text.slice(last), out);
  return out;
}

function parseMentions(text: string, out: RichNode[]) {
  splitBy(
    text,
    MENTION_RE,
    (m, o) => { pushText(o, m[1]); o.push({ type: 'mention', text: m[2] }); },
    (t, o) => pushText(o, t),
  ).forEach((n) => (n.type === 'text' ? pushText(out, n.text) : out.push(n)));
}

function parseStyles(text: string, out: RichNode[]) {
  const m = STYLE_RE.exec(text);
  if (!m) { parseMentions(text, out); return; }
  parseMentions(text.slice(0, m.index + m[1].length), out);
  const children: RichNode[] = [];
  parseStyles(m[3], children);
  out.push({ type: STYLE_OF[m[2] as keyof typeof STYLE_OF], children });
  parseStyles(text.slice(m.index + m[0].length), out);
}

function parseLinks(text: string, out: RichNode[]) {
  splitBy(
    text,
    URL_RE,
    (m, o) => {
      const raw = m[0];
      o.push({ type: 'link', text: raw, href: /^https?:\/\//i.test(raw) ? raw : `https://${raw}` });
    },
    (t, o) => parseStyles(t, o),
  ).forEach((n) => (n.type === 'text' ? pushText(out, n.text) : out.push(n)));
}

/** Découpe un message en nœuds mis en forme. */
export function parseRichText(text: string): RichNode[] {
  return splitBy(
    text,
    CODE_RE,
    (m, o) => o.push({ type: 'code', text: m[1] }),
    (t, o) => parseLinks(t, o),
  );
}

/** Vrai si le message n'a rien à mettre en forme (cas le plus courant). */
export function isPlainText(nodes: RichNode[]): boolean {
  return nodes.length === 0 || (nodes.length === 1 && nodes[0].type === 'text');
}
