import { BadRequestException } from '@nestjs/common';

/**
 * Thème d'une discussion, comme les « thèmes de discussion » de WhatsApp :
 * un fond d'écran et une couleur de messages.
 *
 * Fond d'écran (`chatWallpaper`, `themeWallpaper`) :
 *  - `preset:<id>`           → un fond illustré de Saturn
 *  - `color:#rrggbb`         → une couleur unie
 *  - `url:<adresse>#fit=…`   → une photo importée, avec cadrage et transparence
 *
 * Couleur des messages (`chatBubble`, `themeBubble`) : `#rrggbb|#rrggbb`
 * (dégradé des bulles envoyées).
 */

/** Image de fond : upload interne (relatif) ou URL http(s) absolue. */
function validateImageSrc(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (/^\/uploads\/[\w.-]+$/.test(trimmed)) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

/** Valide un fond d'écran ; null ou '' = fond par défaut. */
export function validateWallpaper(w: unknown): string | null {
  if (w === null || w === undefined || w === '') return null;
  if (typeof w !== 'string')
    throw new BadRequestException("Fond d'écran invalide");
  if (/^preset:[a-z0-9-]{1,50}$/i.test(w)) return w;
  if (/^color:#[0-9a-f]{6}$/i.test(w)) return w.toLowerCase();
  if (w.startsWith('url:')) {
    const raw = w.slice(4);
    const hash = raw.indexOf('#');
    const src = hash >= 0 ? raw.slice(0, hash) : raw;
    const opts = hash >= 0 ? raw.slice(hash + 1) : '';
    if (
      opts &&
      !/^[a-z]{1,5}=[a-z0-9.]{1,10}(&[a-z]{1,5}=[a-z0-9.]{1,10}){0,7}$/i.test(
        opts,
      )
    )
      throw new BadRequestException("Fond d'écran invalide");
    const url = validateImageSrc(src);
    if (!url) throw new BadRequestException("Fond d'écran invalide");
    return opts ? `url:${url}#${opts}` : `url:${url}`;
  }
  throw new BadRequestException("Fond d'écran invalide");
}

/** Valide une couleur de messages ; null ou '' = couleur de Saturn. */
export function validateBubble(b: unknown): string | null {
  if (b === null || b === undefined || b === '') return null;
  if (typeof b === 'string' && /^#[0-9a-f]{6}\|#[0-9a-f]{6}$/i.test(b))
    return b.toUpperCase();
  throw new BadRequestException('Couleur des messages invalide');
}
