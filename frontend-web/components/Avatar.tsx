'use client';

import { useState, type CSSProperties } from 'react';
import { mediaUrl } from '@/lib/media';

const DEFAULT_GRADIENT = 'from-[#2563EB] to-[#60A5FA]';

/**
 * Les couleurs d'avatar sont stockées comme classes Tailwind (« from-[#…] to-[#…] »).
 * Tailwind ne génère que les classes écrites en dur dans le code : une couleur
 * venue de la base (compte démo, application mobile) donnait un avatar vide.
 * On lit donc les deux couleurs et on pose le dégradé en style.
 */
function gradientStyle(value: string): CSSProperties | undefined {
  const from = value.match(/from-\[(#[0-9a-fA-F]{3,8})\]/)?.[1];
  const to = value.match(/to-\[(#[0-9a-fA-F]{3,8})\]/)?.[1];
  if (!from) return undefined;
  return { backgroundImage: `linear-gradient(to bottom right, ${from}, ${to ?? from})` };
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
}

const SIZES = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
};

/**
 * Avatar utilisateur : image résolue via mediaUrl, avec retour automatique
 * aux initiales sur dégradé si l'image ne charge pas (URL morte, 404, réseau).
 */
export function Avatar({ user, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initial = (user.nickname || user.email || '?').charAt(0).toUpperCase();
  const gradient = user.avatarColor || DEFAULT_GRADIENT;
  const sizeClass = SIZES[size];
  const src = !failed ? mediaUrl(user.image) : undefined;

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold flex-shrink-0 overflow-hidden ${
        src ? '' : `bg-gradient-to-br ${gradient}`
      } ${className}`}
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
  );
}
