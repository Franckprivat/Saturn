import { mediaUrl } from '@/lib/media';

interface CardInput {
  name: string;
  bio?: string | null;
  image?: string | null;
  /** Classe Tailwind du dégradé de l'avatar, ex. « from-[#C17629] to-[#D48E45] ». */
  avatarColor?: string | null;
  link: string;
  /** Couleur d'accent, en petite touche seulement (filet sous le pseudo). */
  accent: string;
  /** Canvas du QR code (lien permanent), déjà dessiné. */
  qr: HTMLCanvasElement;
}

const W = 1080;
const H = 1920;

function headingFont() {
  const v = getComputedStyle(document.body).getPropertyValue('--font-heading').trim();
  return v ? `${v}, Helvetica, Arial, sans-serif` : 'Helvetica, Arial, sans-serif';
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Coupe un texte trop long en lignes (au plus `max`), avec « … » à la fin. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= width) { line = next; continue; }
    if (line) lines.push(line);
    line = w;
    if (lines.length === max) break;
  }
  if (lines.length < max && line) lines.push(line);
  if (lines.length === max && words.join(' ') !== lines.join(' ')) {
    let last = lines[max - 1];
    while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
    lines[max - 1] = `${last}…`;
  }
  return lines;
}

/**
 * Carte de profil au format story (1080 × 1920) : photo, pseudo, bio et QR
 * code du lien permanent. Renvoie une image PNG.
 */
export async function renderProfileCard(input: CardInput): Promise<Blob> {
  await document.fonts?.ready;
  const font = headingFont();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Fond : papier chaud de Saturn, doux
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#F5F4EE');
  bg.addColorStop(1, '#EAE7DC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Marque
  ctx.fillStyle = '#2B2A27';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 72px ${font}`;
  ctx.fillText('Saturn', W / 2, 250);

  // Carte blanche
  const cx = 90, cy = 520, cw = W - 180;
  const qs = 640;
  // Hauteur de la carte : pseudo, bio (0 à 2 lignes), QR code et légende
  ctx.font = `500 40px ${font}`;
  const bioLines = input.bio ? wrap(ctx, input.bio, cw - 160, 2) : [];
  const ch = 300 + bioLines.length * 54 + 40 + qs + 170;
  ctx.save();
  ctx.shadowColor = 'rgba(60,52,40,0.12)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#fff';
  roundRect(ctx, cx, cy, cw, ch, 64);
  ctx.fill();
  ctx.restore();

  // Avatar, à cheval sur le haut de la carte
  const r = 110, ax = W / 2, ay = cy;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, r + 12, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ax, ay, r, 0, Math.PI * 2);
  ctx.clip();
  const photo = input.image ? await loadImage(mediaUrl(input.image) || input.image) : null;
  if (photo) {
    ctx.fillStyle = '#F2F0EA';
    ctx.fillRect(ax - r, ay - r, r * 2, r * 2);
    ctx.drawImage(photo, ax - r, ay - r, r * 2, r * 2);
  } else {
    const hex = input.avatarColor?.match(/#[0-9a-fA-F]{6}/g) ?? [];
    const g = ctx.createLinearGradient(ax - r, ay - r, ax + r, ay + r);
    g.addColorStop(0, hex[0] ?? input.accent);
    g.addColorStop(1, hex[1] ?? input.accent);
    ctx.fillStyle = g;
    ctx.fillRect(ax - r, ay - r, r * 2, r * 2);
    ctx.fillStyle = '#fff';
    ctx.font = `700 110px ${font}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(input.name.charAt(0).toUpperCase(), ax, ay + 6);
  }
  ctx.restore();

  // Pseudo et bio
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#1F1E1D';
  ctx.font = `700 72px ${font}`;
  const name = wrap(ctx, input.name, cw - 120, 1)[0] ?? input.name;
  ctx.fillText(name, W / 2, cy + 210);
  ctx.fillStyle = input.accent;
  roundRect(ctx, W / 2 - 40, cy + 236, 80, 6, 3);
  ctx.fill();
  let y = cy + 300;
  ctx.fillStyle = '#6B655C';
  ctx.font = `500 40px ${font}`;
  for (const line of bioLines) {
    ctx.fillText(line, W / 2, y);
    y += 54;
  }

  // QR code (lien permanent) avec le logo au centre
  const qx = (W - qs) / 2, qy = y + 10;
  ctx.drawImage(input.qr, qx, qy, qs, qs);
  const mark = await loadImage('/qr-logo.png');
  if (mark) {
    const ms = 132;
    ctx.fillStyle = '#fff';
    roundRect(ctx, W / 2 - ms / 2 - 10, qy + qs / 2 - ms / 2 - 10, ms + 20, ms + 20, 28);
    ctx.fill();
    ctx.drawImage(mark, W / 2 - ms / 2, qy + qs / 2 - ms / 2, ms, ms);
  }

  ctx.fillStyle = '#6B655C';
  ctx.font = `600 40px ${font}`;
  ctx.fillText('Scanne pour m’ajouter sur Saturn', W / 2, qy + qs + 100);

  // Lien en bas de l'image
  ctx.fillStyle = '#6B655C';
  ctx.font = `600 36px ${font}`;
  ctx.fillText(input.link.replace(/^https?:\/\//, ''), W / 2, Math.min(H - 120, cy + ch + 110));

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('image'))), 'image/png'),
  );
}
