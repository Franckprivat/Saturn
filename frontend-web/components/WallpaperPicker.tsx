'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { WALLPAPER_PRESETS, normalizeWallpaper } from '@/lib/wallpapers';
import { WallpaperAdjuster } from './WallpaperAdjuster';

interface WallpaperPickerProps {
  /** Valeur actuelle (`preset:<id>`, `url:<...>` ou null). */
  value: string | null;
  /** Appelé après persistance réussie. */
  onChange: (value: string | null) => void;
}

/**
 * Choix du fond d'écran des discussions, dans Profil > Paramètres > Apparence.
 * Le choix est persisté dans le profil (PATCH /users/me) : chaque utilisateur
 * retrouve son fond sur tous ses appareils.
 */
export function WallpaperPicker({ value, onChange }: WallpaperPickerProps) {
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState('');
  const persist = async (next: string | null) => {
    setSaving(true);
    setUploadError('');
    try {
      await api.patch('/users/me', { chatWallpaper: next });
      onChange(next);
    } catch {
      setUploadError('Impossible d\'enregistrer le fond.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setUploadError('Choisis une image.'); return; }
    if (file.size > 10 * 1024 * 1024) { setUploadError('Image trop lourde (10 Mo max).'); return; }
    setSaving(true);
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload', fd);
      await persist(`url:${res.data.url}`);
    } catch {
      setUploadError('Erreur lors de l\'upload.');
      setSaving(false);
    }
  };

  const isCustom = !!value?.startsWith('url:');

  // Cadrage / transparence de l'image perso : aperçu immédiat, enregistrement
  // groupé quand on arrête de régler (pas un PATCH à chaque pixel).
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => { setDraft(null); }, [value]);
  useEffect(() => {
    if (draft === null || draft === value) return;
    const t = setTimeout(() => { void persist(draft); }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  return (
    <div>
          <div className="grid grid-cols-3 gap-2">
            {/* Par défaut (thème) */}
            <button onClick={() => persist(null)} disabled={saving}
              className="h-14 rounded-xl flex items-center justify-center text-[10px] font-semibold transition"
              style={{
                background: 'var(--sat-main)',
                border: !value ? '2px solid var(--sat-accent)' : '1px solid var(--sat-border-2)',
                color: 'var(--sat-muted)',
              }}>
              Défaut
            </button>

            {WALLPAPER_PRESETS.map((p) => {
              const active = normalizeWallpaper(value) === `preset:${p.id}`;
              return (
                <button key={p.id} onClick={() => persist(`preset:${p.id}`)} disabled={saving} title={p.label}
                  className="h-14 rounded-xl transition"
                  style={{
                    background: p.css,
                    backgroundColor: 'var(--sat-main)',
                    border: active ? '2px solid var(--sat-accent)' : '1px solid var(--sat-border-2)',
                  }} />
              );
            })}
          </div>

          {/* Image personnalisée */}
          <div className="mt-3 space-y-2">
            <button onClick={() => fileRef.current?.click()} disabled={saving}
              className="w-full py-2 rounded-xl text-xs font-bold transition disabled:opacity-50"
              style={{
                background: isCustom ? 'rgba(160,22,217,0.12)' : 'var(--sat-hover)',
                border: isCustom ? '1.5px solid var(--sat-accent)' : '1px solid var(--sat-border-2)',
                color: isCustom ? 'var(--sat-accent)' : 'var(--sat-text)',
              }}>
              {saving ? 'Enregistrement…' : isCustom ? '✓ Image personnalisée — en changer' : 'Importer une image'}
            </button>
            {isCustom && value && <WallpaperAdjuster value={draft ?? value} onChange={setDraft} />}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            {uploadError && <p className="text-[11px]" style={{ color: '#EF4444' }}>{uploadError}</p>}
          </div>
    </div>
  );
}
