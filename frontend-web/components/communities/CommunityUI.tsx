'use client';

import { useState, type ReactNode } from 'react';
import { ChevronRight, X, type LucideIcon } from 'lucide-react';
import { mediaUrl } from '@/lib/media';

/**
 * Petits éléments partagés par les écrans des communautés, dans le style
 * du profil : blocs arrondis qui regroupent des lignes, boutons pilule,
 * icônes Lucide.
 */

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

export const CARD = 'bg-[var(--sat-surface)] border border-[var(--sat-border)] rounded-3xl';

/** Bloc arrondi qui regroupe des lignes. */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(CARD, 'overflow-hidden', className)}>{children}</div>;
}

/** Titre discret au-dessus d'un bloc. */
export function GroupTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 px-5 mb-2">
      <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--sat-muted)]">{children}</p>
      {action}
    </div>
  );
}

export function PillButton({ icon: Icon, label, onClick, primary, className }: {
  icon: LucideIcon; label: string; onClick: () => void; primary?: boolean; className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-bold transition',
        primary
          ? 'bg-[var(--sat-accent)] text-white hover:opacity-90'
          : 'bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-text)]',
        className,
      )}
    >
      <Icon size={17} strokeWidth={2.2} />
      {label}
    </button>
  );
}

/** Ligne d'un bloc : icône, libellé, valeur grise et chevron. Le trait de séparation commence après l'icône. */
export function Row({ icon: Icon, label, value, danger, onClick }: {
  icon: LucideIcon; label: string; value?: string; danger?: boolean; onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="group/row w-full flex items-center gap-4 pl-5 text-left transition hover:bg-[var(--sat-hover)]">
      <Icon size={21} strokeWidth={1.8} className={danger ? 'text-[#EF4444]' : 'text-[var(--sat-text)]'} />
      <span className="flex-1 min-w-0 flex items-center gap-3 py-3.5 pr-4 border-b border-[var(--sat-border)] group-last/row:border-transparent">
        <span className={cn('flex-1 truncate text-[15px] font-medium', danger ? 'text-[#EF4444]' : 'text-[var(--sat-text)]')}>{label}</span>
        {value && <span className="text-sm text-[var(--sat-muted)] truncate">{value}</span>}
        {!danger && <ChevronRight size={18} className="text-[var(--sat-faint)] flex-shrink-0" />}
      </span>
    </button>
  );
}

/** Image de la communauté, ou son initiale sur le dégradé Saturn. */
export function CommunityAvatar({ name, image, size = 44, className }: {
  name: string; image?: string | null; size?: number; className?: string;
}) {
  return (
    <div
      className={cn('flex items-center justify-center font-bold text-white overflow-hidden flex-shrink-0', className)}
      style={{
        width: size, height: size, borderRadius: size * 0.3, fontSize: size * 0.4,
        background: image ? 'var(--sat-hover)' : 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))',
      }}
    >
      {image ? <img src={mediaUrl(image)} loading="lazy" className="w-full h-full object-cover" alt="" /> : name.charAt(0).toUpperCase()}
    </div>
  );
}

/** Fenêtre centrée, dans le style des autres modales de Saturn. */
export function Dialog({ title, onClose, children, width = 'max-w-sm' }: {
  title: string; onClose: () => void; children: ReactNode; width?: string;
}) {
  return (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className={cn('w-full rounded-3xl p-5 shadow-2xl', width)}
        style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}
        role="dialog" aria-modal="true" aria-label={title}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-[var(--sat-text)]">{title}</h2>
          <button onClick={onClose} aria-label="Fermer"
            className="w-8 h-8 rounded-full flex items-center justify-center transition bg-[var(--sat-hover)] hover:bg-[var(--sat-active)] text-[var(--sat-muted)]">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const INPUT = 'w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none bg-[var(--sat-void)] border border-[var(--sat-border-2)] text-[var(--sat-text)] focus:border-[var(--sat-accent)]';

/** Remplace window.confirm : question, explication et bouton d'action (rouge si danger). */
export function ConfirmDialog({ title, text, confirmLabel, danger, onConfirm, onClose }: {
  title: string; text?: string; confirmLabel: string; danger?: boolean;
  onConfirm: () => void | Promise<void>; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title={title} onClose={onClose}>
      {text && <p className="text-sm mb-5 text-[var(--sat-muted)]">{text}</p>}
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-full text-sm font-bold bg-[var(--sat-hover)] text-[var(--sat-text)]">Annuler</button>
        <button
          disabled={busy}
          onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}
          className="flex-1 py-2.5 rounded-full text-sm font-bold text-white transition disabled:opacity-50"
          style={{ background: danger ? '#EF4444' : 'var(--sat-accent)' }}>
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

/** Remplace window.prompt : un champ, un bouton. */
export function PromptDialog({ title, label, placeholder, initialValue = '', confirmLabel, required = true, maxLength = 100, onSubmit, onClose }: {
  title: string; label?: string; placeholder?: string; initialValue?: string; confirmLabel: string;
  required?: boolean; maxLength?: number;
  onSubmit: (value: string) => void | Promise<void>; onClose: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const disabled = busy || (required && !value.trim());
  const submit = async () => {
    if (disabled) return;
    setBusy(true);
    try { await onSubmit(value.trim()); } finally { setBusy(false); }
  };
  return (
    <Dialog title={title} onClose={onClose}>
      {label && <label className="text-[11px] font-bold uppercase tracking-widest block mb-1.5 text-[var(--sat-muted)]">{label}</label>}
      <input autoFocus value={value} maxLength={maxLength} placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') void submit(); }}
        className={cn(INPUT, 'mb-4')} />
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-full text-sm font-bold bg-[var(--sat-hover)] text-[var(--sat-text)]">Annuler</button>
        <button onClick={submit} disabled={disabled}
          className="flex-1 py-2.5 rounded-full text-sm font-bold text-white transition disabled:opacity-40 bg-[var(--sat-accent)]">
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

export { INPUT as INPUT_CLASS };
