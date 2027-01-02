'use client';

import { useState, type CSSProperties } from 'react';
import { mediaUrl } from '@/lib/media';
import { readable } from '@/lib/convPrefs';

const DEFAULT_GRADIENT = 'from-[#9D5A14] to-[#7A4410]';

/**
 * Les couleurs d'avatar sont stockées comme classes Tailwind (« from-[#…] to-[#…] »).
 * Tailwind ne génère que les classes écrites en dur dans le code : une couleur
 * venue de la base (compte démo, application mobile) donnait un avatar vide.
 * On lit donc les deux couleurs et on pose le dégradé en style.
 */
function gradientStyle(value: string): CSSProperties | undefined {
  const from = value.match(/from-\[(#[0-9a-fA-F]{3,8})\]/)?.[1];
  if (!from || from.length !== 7) return undefined;
  // Une seule teinte (la première couleur, puis une nuance plus foncée), assez
  // sombre pour l'initiale blanche, même pour les anciennes couleurs à deux teintes.
  return { backgroundImage: `linear-gradient(to bottom right, ${readable(from, 4.5)}, ${readable(from, 7)})` };
}

interface AvatarProps {
  user: {
    nickname?: string | null;
    email?: string | null;
    image?: string | null;
    avatarColor?: string | null;
  };
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  /**
   * Anneau façon daisyUI (« ring ring-offset ») : `accent` pour l'avatar mis en
   * avant (profil), `soft` pour les listes et messages, `none` pour l'enlever.
   */
  ring?: 'accent' | 'soft' | 'none';
}

const SIZES = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
};

/** Un avatar reste toujours un cercle, même si on lui passe rounded-2xl. */
function withoutRadius(className: string) {
  return className.replace(/(^|\s)rounded(-[a-z0-9]+)?(?=\s|$)/g, ' ');
}

export function ringClass(ring: 'accent' | 'soft' | 'none', thin: boolean) {
  if (ring === 'none') return '';
  const width = thin ? 'ring-1 ring-offset-1' : 'ring-2 ring-offset-2';
  const color = ring === 'accent' ? 'ring-primary' : 'ring-primary/25';
  return `${width} ${color} ring-offset-base-100`;
}

/**
 * Avatar utilisateur, sur le modèle du composant avatar de daisyUI
 * (`avatar` > cercle > image), toujours rond.
 * Une image (photo, avatar DiceBear transparent) se pose sur un disque beige
 * qui la met en relief ; sans image, c'est l'initiale sur le dégradé choisi.
 * Si l'image ne charge pas (URL morte, 404, réseau), on revient à l'initiale.
 */
export function Avatar({ user, size = 'md', className = '', ring }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initial = (user.nickname || user.email || '?').charAt(0).toUpperCase();
  const gradient = user.avatarColor || DEFAULT_GRADIENT;
  const src = !failed ? mediaUrl(user.image) : undefined;
  const ringStyle = ringClass(ring ?? (size === 'lg' ? 'accent' : 'soft'), size === 'xs' || size === 'sm');

  return (
    <div className={`avatar flex-shrink-0 ${src ? '' : 'avatar-placeholder'}`}>
      <div
        className={`${SIZES[size]} ${withoutRadius(className)} rounded-full! ${ringStyle} flex! items-center justify-center font-bold overflow-hidden ${
          src ? 'sat-avatar-bg' : `bg-gradient-to-br ${gradient}`
        }`}
        style={src ? undefined : gradientStyle(gradient)}
      >
        {src ? (
          <img
            src={src}
            alt={initial}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-white">{initial}</span>
        )}
      </div>
    </div>
  );
}
