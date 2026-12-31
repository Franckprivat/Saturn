'use client';

import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react';
import { AttachIcon, FileIcon, ImageIcon } from '@/components/Icons';

/**
 * Types acceptés par le serveur (backend/src/upload/file-types.ts) : le
 * sélecteur du navigateur ne propose que ceux-là, pour éviter un refus après
 * coup.
 */
export const MEDIA_ACCEPT = 'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm';
export const DOCUMENT_ACCEPT = '.pdf,.txt,application/pdf,text/plain,audio/mpeg,audio/mp4,audio/ogg,audio/webm,.mp3,.m4a,.ogg';

interface Props {
  disabled?: boolean;
  onFile: (file: File) => void;
}

interface Option {
  key: 'media' | 'document';
  label: string;
  hint: string;
  Icon: ComponentType<{ size?: number; style?: CSSProperties }>;
  color: string;
  accept: string;
}

const OPTIONS: Option[] = [
  { key: 'document', label: 'Document', hint: 'PDF, texte, audio', Icon: FileIcon, color: 'var(--sat-text)', accept: DOCUMENT_ACCEPT },
  { key: 'media', label: 'Photos et vidéos', hint: 'Depuis la galerie', Icon: ImageIcon, color: 'var(--sat-accent)', accept: MEDIA_ACCEPT },
];

/**
 * Bouton « + » de la zone de saisie : il pivote en « × » et déplie un petit
 * menu (façon WhatsApp) pour choisir entre la galerie et un document.
 */
export function AttachMenu({ disabled, onFile }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fermeture au clic à l'extérieur et avec Échap
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (opt: Option) => {
    setOpen(false);
    const input = inputRef.current;
    if (!input) return;
    input.accept = opt.accept;
    input.click();
  };

  return (
    <div ref={rootRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        title="Joindre"
        aria-label="Joindre un fichier"
        aria-haspopup="menu"
        aria-expanded={open}
        className="w-10 h-11 flex items-center justify-center transition-colors"
        style={{ color: open ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
      >
        <span className={`sat-attach-toggle ${open ? 'is-open' : ''}`}>
          <AttachIcon size={20} />
        </span>
      </button>

      <div
        role="menu"
        aria-hidden={!open}
        className={`sat-attach-menu absolute bottom-full left-0 mb-3 z-40 ${open ? 'is-open' : ''}`}
      >
        <div
          className="flex flex-col gap-1 p-1.5 rounded-2xl min-w-[220px]"
          style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', boxShadow: '0 12px 32px rgba(43, 42, 39, 0.14)' }}
        >
          {OPTIONS.map((opt, i) => (
            <button
              key={opt.key}
              type="button"
              role="menuitem"
              tabIndex={open ? 0 : -1}
              onClick={() => choose(opt)}
              className="sat-attach-item flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors hover:bg-[var(--sat-hover)]"
              // Les options apparaissent l'une après l'autre, la plus proche du bouton en dernier
              style={{ '--sat-delay': `${(OPTIONS.length - 1 - i) * 45}ms` } as CSSProperties}
            >
              <span className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-white"
                style={{ background: opt.color }}>
                <opt.Icon size={19} />
              </span>
              <span className="flex flex-col min-w-0">
                <span className="text-sm font-semibold" style={{ color: 'var(--sat-text)' }}>{opt.label}</span>
                <span className="text-xs" style={{ color: 'var(--sat-faint)' }}>{opt.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </div>
  );
}
