'use client';

import { useRef, useState } from 'react';
import {
  WALLPAPER_OPACITY_DEFAULT,
  WALLPAPER_OPACITY_MIN,
  formatCustomWallpaper,
  parseCustomWallpaper,
  wallpaperStyle,
} from '@/lib/wallpapers';

interface WallpaperAdjusterProps {
  /** Valeur actuelle : `url:<adresse>` (avec ou sans réglages). */
  value: string;
  /** Nouvelle valeur, à chaque réglage. */
  onChange: (value: string) => void;
  /** Dégradé des bulles envoyées dans l'aperçu. */
  bubble?: string;
}

/**
 * Réglages d'une image de fond personnalisée (façon WhatsApp) :
 * cadrage (glisser l'image, la recentrer ou l'afficher entière et centrée)
 * et transparence (image bien visible ↔ plus transparente pour laisser
 * ressortir les messages).
 */
export function WallpaperAdjuster({ value, onChange, bubble }: WallpaperAdjusterProps) {
  const wp = parseCustomWallpaper(value);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [grabbing, setGrabbing] = useState(false);
  if (!wp) return null;

  const opacity = wp.opacity ?? WALLPAPER_OPACITY_DEFAULT;
  const set = (patch: Partial<typeof wp>) => onChange(formatCustomWallpaper({ ...wp, opacity, ...patch }));
  const centered = wp.fit === 'contain' || (wp.x === 50 && wp.y === 50);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wp.fit !== 'cover') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: wp.x, y: wp.y };
    setGrabbing(true);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const r = e.currentTarget.getBoundingClientRect();
    // Glisser vers la droite montre la partie gauche de l'image (comme sur un téléphone)
    const x = Math.min(100, Math.max(0, d.x - ((e.clientX - d.px) / r.width) * 100));
    const y = Math.min(100, Math.max(0, d.y - ((e.clientY - d.py) / r.height) * 100));
    if (Math.round(x) !== wp.x || Math.round(y) !== wp.y) set({ x, y });
  };
  const endDrag = () => { drag.current = null; setGrabbing(false); };

  const segBtn = (active: boolean) => ({
    background: active ? 'var(--sat-accent)' : 'transparent',
    color: active ? '#fff' : 'var(--sat-text)',
  });

  return (
    <div className="space-y-3 rounded-2xl p-3" style={{ background: 'var(--sat-hover)', border: '1px solid var(--sat-border-2)' }}>
      {/* Aperçu : on y fait glisser l'image pour choisir le cadrage */}
      <div
        className="relative h-40 rounded-xl overflow-hidden px-3 py-3 flex flex-col justify-end gap-1.5 select-none touch-none"
        style={{
          ...wallpaperStyle(value),
          border: '1px solid var(--sat-border-2)',
          cursor: wp.fit === 'cover' ? (grabbing ? 'grabbing' : 'grab') : 'default',
        }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
        role="img" aria-label="Aperçu du fond de discussion">
        <span className="self-start max-w-[70%] px-3 py-1.5 rounded-2xl rounded-bl-md text-xs shadow-sm pointer-events-none"
          style={{ background: 'var(--sat-surface)', color: 'var(--sat-text)' }}>Salut, ça va ?</span>
        <span className="self-end max-w-[70%] px-3 py-1.5 rounded-2xl rounded-br-md text-xs text-white shadow-sm pointer-events-none"
          style={{ background: bubble ?? 'linear-gradient(135deg, var(--sat-accent), var(--sat-accent2))' }}>Oui et toi ?</span>
        {wp.fit === 'cover' && (
          <span className="absolute top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white pointer-events-none"
            style={{ background: 'rgba(0,0,0,0.45)' }}>Fais glisser pour cadrer</span>
        )}
      </div>

      {/* Affichage */}
      <div className="flex items-center gap-2">
        <div className="flex flex-1 p-0.5 rounded-lg" style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
          <button type="button" onClick={() => set({ fit: 'cover' })}
            className="flex-1 py-1.5 rounded-md text-[11px] font-bold transition" style={segBtn(wp.fit === 'cover')}>
            Remplir
          </button>
          <button type="button" onClick={() => set({ fit: 'contain' })}
            className="flex-1 py-1.5 rounded-md text-[11px] font-bold transition" style={segBtn(wp.fit === 'contain')}>
            Image entière
          </button>
        </div>
        <button type="button" onClick={() => set({ x: 50, y: 50 })} disabled={centered}
          className="px-3 py-1.5 rounded-lg text-[11px] font-bold transition disabled:opacity-40"
          style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }}>
          Centrer
        </button>
      </div>

      {/* Transparence */}
      <div>
        <div className="flex items-baseline justify-between mb-1">
          <label htmlFor="wp-opacity" className="text-[11px] font-semibold" style={{ color: 'var(--sat-text)' }}>
            Visibilité de l&apos;image
          </label>
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--sat-muted)' }}>{opacity} %</span>
        </div>
        <input id="wp-opacity" type="range" min={WALLPAPER_OPACITY_MIN} max={100} step={5} value={opacity}
          onChange={(e) => set({ opacity: Number(e.target.value) })}
          className="w-full" style={{ accentColor: 'var(--sat-accent)' }} />
        <div className="flex justify-between text-[10px]" style={{ color: 'var(--sat-muted)' }}>
          <span>Transparente</span><span>Bien visible</span>
        </div>
      </div>
    </div>
  );
}
