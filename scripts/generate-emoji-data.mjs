#!/usr/bin/env node
/**
 * Génère les données des émojis Fluent pour le site et le mobile.
 *
 *   node scripts/generate-emoji-data.mjs
 *
 * Sources (licence MIT, téléchargées depuis le registre npm) :
 * - @lobehub/fluent-emoji-3d : les images 3D de Fluent Emoji (Microsoft, MIT),
 *   nommées par points de code. Le site les sert lui-même (copiées dans
 *   public/emoji/ par frontend-web/scripts/copy-emoji.mjs) : seule la liste des
 *   noms de fichiers est gardée ici. Garder la même version que la
 *   devDependency de frontend-web.
 * - emojibase-data : noms et mots-clés en français, groupes et ordre Unicode.
 *
 * Écrit, à l'identique dans les deux applis :
 * - lib/emoji/fluent-files.ts : les émojis qui ont une image Fluent
 * - lib/emoji/catalog.ts      : le catalogue du sélecteur (groupes, recherche)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FLUENT_PACKAGE = '@lobehub/fluent-emoji-3d@1.1.0';
const EMOJIBASE_PACKAGE = 'emojibase-data@18.0.0';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'saturn-emoji-'));

function fetchPackage(spec) {
  const out = execFileSync('npm', ['pack', spec, '--silent', '--pack-destination', work], { encoding: 'utf8' });
  const tgz = out.trim().split('\n').pop();
  const dir = join(work, tgz.replace(/\.tgz$/, ''));
  mkdirSync(dir);
  execFileSync('tar', ['xzf', join(work, tgz), '-C', dir]);
  return join(dir, 'package');
}

/** Clé d'un émoji : ses points de code en hexadécimal, sans le sélecteur FE0F. */
function keyOf(hexParts) {
  return hexParts
    .map((h) => parseInt(h, 16))
    .filter((cp) => cp !== 0xfe0f)
    .map((cp) => cp.toString(16))
    .join('-');
}

const fluentDir = fetchPackage(FLUENT_PACKAGE);
const emojibaseDir = fetchPackage(EMOJIBASE_PACKAGE);

// ── Images Fluent disponibles ──────────────────────────────
const files = readdirSync(join(fluentDir, 'assets'))
  .filter((f) => f.endsWith('.webp'))
  .map((f) => f.slice(0, -5))
  .sort();
const fileByKey = new Map();
for (const f of files) {
  const k = keyOf(f.split('-'));
  // Deux fichiers pour la même clé : garder la forme complète (avec FE0F)
  if (!fileByKey.has(k) || f.includes('fe0f')) fileByKey.set(k, f);
}

// ── Catalogue français ────────────────────────────────────
const GROUPS = [
  { id: 0, key: 'smileys', label: 'Émotions', icon: '😀' },
  { id: 1, key: 'people', label: 'Personnes', icon: '👋' },
  { id: 3, key: 'nature', label: 'Animaux et nature', icon: '🐻' },
  { id: 4, key: 'food', label: 'Nourriture', icon: '🍔' },
  { id: 5, key: 'travel', label: 'Voyages', icon: '🚀' },
  { id: 6, key: 'activities', label: 'Activités', icon: '⚽' },
  { id: 7, key: 'objects', label: 'Objets', icon: '💡' },
  { id: 8, key: 'symbols', label: 'Symboles', icon: '❤️' },
  { id: 9, key: 'flags', label: 'Drapeaux', icon: '🏁' },
];

const normalize = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();

const data = JSON.parse(readFileSync(join(emojibaseDir, 'fr', 'data.json'), 'utf8'));
const byGroup = new Map(GROUPS.map((g) => [g.id, []]));
for (const e of data.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
  const list = byGroup.get(e.group);
  if (!list) continue;
  const k = keyOf(e.hexcode.split('-'));
  if (!fileByKey.has(k)) continue; // pas d'image Fluent : pas dans le sélecteur
  const words = [...new Set([e.label, ...(e.tags ?? [])].map(normalize))].join(' ');
  const label = e.label.charAt(0).toUpperCase() + e.label.slice(1);
  list.push([e.emoji, label, words]);
}

const header = `// Fichier généré par scripts/generate-emoji-data.mjs : ne pas modifier à la main.\n`;

const filesTs = `${header}// Images 3D de Fluent Emoji (Microsoft, licence MIT), paquet npm ${FLUENT_PACKAGE}.
// Un nom par image : points de code en hexadécimal, séparés par des tirets.
export const FLUENT_PACKAGE = '${FLUENT_PACKAGE}';
export const FLUENT_FILES = '${[...fileByKey.values()].sort().join(' ')}';
`;

const catalogTs = `${header}// Noms et mots-clés français : emojibase-data (licence MIT), ${EMOJIBASE_PACKAGE}.
// Seuls les émojis qui ont une image Fluent sont listés.
export interface EmojiGroup {
  key: string;
  label: string;
  icon: string;
  /** [émoji, nom, mots-clés en minuscules sans accents] */
  emojis: [string, string, string][];
}

export const EMOJI_GROUPS: EmojiGroup[] = ${JSON.stringify(
  GROUPS.map((g) => ({ key: g.key, label: g.label, icon: g.icon, emojis: byGroup.get(g.id) })),
  null,
  0,
).replace(/\],\[/g, '],\n[').replace(/\{"key"/g, '\n{"key"')};
`;

for (const app of ['frontend-web', 'frontend-mobile']) {
  const dir = join(root, app, 'lib', 'emoji');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'fluent-files.ts'), filesTs);
  writeFileSync(join(dir, 'catalog.ts'), catalogTs);
}

const total = GROUPS.reduce((n, g) => n + byGroup.get(g.id).length, 0);
console.log(`${fileByKey.size} images Fluent, ${total} émojis dans le sélecteur.`);
