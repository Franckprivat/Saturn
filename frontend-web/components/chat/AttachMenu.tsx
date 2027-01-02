'use client';

import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react';
import { AttachIcon, FileIcon, ImageIcon, PollIcon } from '@/components/ui/Icons';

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
  /** Ouvre la création d'un sondage (absent = pas d'option Sondage). */
  onPoll?: () => void;
}

interface Option {
  key: 'media' | 'document' | 'poll';
  label: string;
  hint: string;
  Icon: ComponentType<{ size?: number; style?: CSSProperties }>;
  color: string;
  accept: string;
}

const OPTIONS: Option[] = [
  { key: 'media', label: 'Photos', hint: 'Photos et vidéos de la galerie', Icon: ImageIcon, color: 'var(--sat-accent)', accept: MEDIA_ACCEPT },
  { key: 'document', label: 'Document', hint: 'PDF, texte ou audio', Icon: FileIcon, color: 'var(--sat-accent2)', accept: DOCUMENT_ACCEPT },
];
const POLL_OPTION: Option = { key: 'poll', label: 'Sondage', hint: 'Poser une question avec des choix', Icon: PollIcon, color: '#16A34A', accept: '' };

/**
 * Bouton « + » de la zone de saisie : il pivote en « × » et déplie un petit
 * menu (façon WhatsApp) pour choisir entre la galerie et un document.
 */
export function AttachMenu({ disabled, onFile, onPoll }: Props) {
  const options = onPoll ? [...OPTIONS, POLL_OPTION] : OPTIONS;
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
    if (opt.key === 'poll') { onPoll?.(); return; }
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
          className="flex gap-1 p-3 rounded-3xl"
          style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', boxShadow: '0 12px 32px rgba(43, 42, 39, 0.14)' }}
        >
          {options.map((opt, i) => (
            <button
              key={opt.key}
              type="button"
              role="menuitem"
              tabIndex={open ? 0 : -1}
              onClick={() => choose(opt)}
              title={opt.hint}
              className="sat-attach-item group flex flex-col items-center gap-1.5 w-24 py-1 rounded-2xl"
              // Les options apparaissent l'une après l'autre, de gauche à droite
              style={{ '--sat-delay': `${i * 30}ms` } as CSSProperties}
            >
              {/* Pastille arrondie avec l'icône en couleur (façon WhatsApp) */}
              <span className="w-[68px] h-[46px] rounded-full flex items-center justify-center transition-colors group-hover:bg-[var(--sat-active)]"
                style={{ background: 'var(--sat-hover)', color: opt.color }}>
                <opt.Icon size={24} />
              </span>
              <span className="text-[13px] font-medium" style={{ color: 'var(--sat-text)' }}>{opt.label}</span>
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
