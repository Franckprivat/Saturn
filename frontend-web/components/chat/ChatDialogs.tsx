'use client';

import { createPortal } from 'react-dom';
import { useEffect, useMemo, useState } from 'react';
import { Check, ListPlus, Lock, Plus, UserPlus, Users, X } from 'lucide-react';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { mediaUrl } from '@/lib/media';
import { toast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import { useChatStore, type Conversation } from '@/store/chatStore';
import { useChatExtrasStore } from '@/store/chatExtrasStore';

/** Fenêtre de dialogue commune : feuille en bas sur téléphone, carte centrée sur ordinateur. */
export function Modal({ title, subtitle, icon, onClose, children, footer, label }: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  label?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Portail : un parent animé (transform) piègerait `fixed` dans le panneau
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose} role="dialog" aria-modal="true" aria-label={label ?? title}>
      <div className="w-full sm:max-w-sm max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-2xl"
        style={{ background: 'var(--sat-surface)', color: 'var(--sat-text)', border: '1px solid var(--sat-border-2)' }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3 px-5 pt-5">
          {icon && (
            <span className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: 'var(--sat-hover)', color: 'var(--sat-accent)' }}>{icon}</span>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="text-[17px] font-extrabold leading-tight">{title}</h3>
            {subtitle && <p className="text-[13px] mt-1 leading-snug" style={{ color: 'var(--sat-muted)' }}>{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Fermer"
            className="w-9 h-9 -mr-2 -mt-1 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)] transition flex-shrink-0">
            <X size={19} />
          </button>
        </div>
        {children && <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">{children}</div>}
        {footer && <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1 flex flex-col gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

const PRIMARY = 'w-full py-3 rounded-2xl text-sm font-bold text-white transition disabled:opacity-50';
const SECONDARY = 'w-full py-3 rounded-2xl text-sm font-bold transition hover:bg-[var(--sat-active)]';

export function PrimaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) {
  const { danger, className, style, ...rest } = props;
  return <button {...rest} className={`${PRIMARY} ${className ?? ''}`}
    style={{ background: danger ? 'var(--sat-danger, #B3261E)' : 'var(--sat-accent)', ...style }} />;
}

export function SecondaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className, style, ...rest } = props;
  return <button {...rest} className={`${SECONDARY} ${className ?? ''}`}
    style={{ background: 'var(--sat-hover)', color: 'var(--sat-text)', ...style }} />;
}

/** Confirmation simple (effacer la discussion…). */
export function ConfirmDialog({ title, text, confirmLabel, danger, onConfirm, onClose }: {
  title: string; text: string; confirmLabel: string; danger?: boolean;
  onConfirm: () => Promise<void> | void; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} subtitle={text} onClose={onClose}
      footer={<>
        <PrimaryButton danger={danger} disabled={busy} onClick={async () => {
          setBusy(true);
          try { await onConfirm(); onClose(); } finally { setBusy(false); }
        }}>{busy ? '…' : confirmLabel}</PrimaryButton>
        <SecondaryButton onClick={onClose}>Annuler</SecondaryButton>
      </>} />
  );
}

/** Champ de code à chiffres, masqué, qui ne garde que les chiffres. */
function CodeInput({ value, onChange, autoFocus, label, onEnter }: {
  value: string; onChange: (v: string) => void; autoFocus?: boolean; label: string; onEnter?: () => void;
}) {
  return (
    <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 8))}
      onKeyDown={(e) => { if (e.key === 'Enter') onEnter?.(); }}
      type="password" inputMode="numeric" autoComplete="off" autoFocus={autoFocus} aria-label={label} placeholder={label}
      className="w-full text-center text-2xl tracking-[0.5em] font-bold py-3 rounded-2xl focus:outline-none placeholder:text-sm placeholder:tracking-normal placeholder:font-medium"
      style={{ background: 'var(--sat-hover)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />
  );
}

/**
 * Code secret des discussions verrouillées.
 * - `verify` : ouvrir les discussions verrouillées.
 * - `create` : choisir le code (la première fois qu'on verrouille une discussion).
 */
export function LockCodeDialog({ mode, onDone, onClose }: {
  mode: 'verify' | 'create'; onDone: (code: string) => void; onClose: () => void;
}) {
  const { verifyLockCode, setLockCode } = useChatExtrasStore();
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = code.length >= 4 && (mode === 'verify' || confirm === code);

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'verify') await verifyLockCode(code);
      else await setLockCode(code);
      onDone(code);
    } catch (err) {
      setError(apiErrorMessage(err, 'Code secret incorrect'));
      setCode('');
    } finally { setBusy(false); }
  };

  return (
    <Modal icon={<Lock size={18} />}
      title={mode === 'verify' ? 'Discussions verrouillées' : 'Choisis un code secret'}
      subtitle={mode === 'verify'
        ? 'Entre ton code secret pour afficher tes discussions verrouillées.'
        : 'Il protège tes discussions verrouillées, sur le site comme sur l’appli. 4 à 8 chiffres.'}
      onClose={onClose}
      footer={<PrimaryButton disabled={!valid || busy} onClick={submit}>
        {busy ? 'Vérification…' : mode === 'verify' ? 'Déverrouiller' : 'Enregistrer le code'}
      </PrimaryButton>}>
      <div className="space-y-2.5">
        <CodeInput value={code} onChange={setCode} autoFocus label="Code secret" onEnter={mode === 'verify' ? submit : undefined} />
        {mode === 'create' && (
          <CodeInput value={confirm} onChange={setConfirm} label="Confirme le code" onEnter={submit} />
        )}
        {mode === 'create' && confirm.length >= 4 && confirm !== code && (
          <p className="text-xs text-center" style={{ color: '#B3261E' }}>Les deux codes ne correspondent pas.</p>
        )}
        {error && <p className="text-xs text-center" style={{ color: '#B3261E' }}>{error}</p>}
      </div>
    </Modal>
  );
}

/** Nouvelle liste de discussions, éventuellement avec une première discussion. */
export function NewListDialog({ conversationId, onClose, onCreated }: {
  conversationId?: string; onClose: () => void; onCreated?: (id: string) => void;
}) {
  const createList = useChatExtrasStore((s) => s.createList);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      const list = await createList(name.trim(), conversationId ? [conversationId] : undefined);
      toast(`Liste « ${list.name} » créée`, 'success');
      onCreated?.(list.id);
      onClose();
    } catch (err) {
      toast(apiErrorMessage(err, 'Création de la liste impossible'), 'error');
    } finally { setBusy(false); }
  };
  return (
    <Modal icon={<ListPlus size={18} />} title="Nouvelle liste"
      subtitle="Regroupe des discussions (Famille, Travail…) pour les retrouver d’un clic en haut de la liste."
      onClose={onClose}
      footer={<PrimaryButton disabled={!name.trim() || busy} onClick={submit}>{busy ? 'Création…' : 'Créer la liste'}</PrimaryButton>}>
      <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} autoFocus
        onKeyDown={(e) => { if (e.key === 'Enter') void submit(); }}
        placeholder="Nom de la liste" aria-label="Nom de la liste"
        className="w-full px-4 py-3 rounded-2xl text-sm focus:outline-none"
        style={{ background: 'var(--sat-hover)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-text)' }} />
    </Modal>
  );
}

/** « Ajouter à une liste » : coche ou décoche les listes de la discussion. */
export function ListPickerDialog({ conversationId, title, onClose }: {
  conversationId: string; title: string; onClose: () => void;
}) {
  const { lists, listsLoaded, loadLists, setInList } = useChatExtrasStore();
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => { if (!listsLoaded) loadLists().catch(() => {}); }, [listsLoaded, loadLists]);

  const toggle = async (listId: string, inList: boolean) => {
    setPending(listId);
    try { await setInList(listId, conversationId, !inList); }
    catch (err) { toast(apiErrorMessage(err, 'Modification impossible'), 'error'); }
    finally { setPending(null); }
  };

  if (creating) return <NewListDialog conversationId={conversationId} onClose={() => setCreating(false)} />;

  return (
    <Modal icon={<ListPlus size={18} />} title="Ajouter à une liste" subtitle={title} onClose={onClose}
      footer={<SecondaryButton onClick={onClose}>Terminé</SecondaryButton>}>
      <div className="-mx-2 space-y-0.5">
        <button onClick={() => setCreating(true)}
          className="w-full flex items-center gap-3 px-2 py-2.5 rounded-2xl hover:bg-[var(--sat-hover)] transition text-left">
          <span className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: 'var(--sat-hover)', color: 'var(--sat-accent)' }}>
            <Plus size={18} />
          </span>
          <span className="text-[15px] font-semibold" style={{ color: 'var(--sat-accent)' }}>Nouvelle liste</span>
        </button>
        {!listsLoaded && <div className="py-4 flex justify-center"><Spinner size={16} /></div>}
        {lists.map((l) => {
          const on = l.conversationIds.includes(conversationId);
          return (
            <button key={l.id} onClick={() => toggle(l.id, on)} disabled={pending === l.id} aria-pressed={on}
              className="w-full flex items-center gap-3 px-2 py-2.5 rounded-2xl hover:bg-[var(--sat-hover)] transition text-left disabled:opacity-60">
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-medium truncate">{l.name}</span>
                <span className="block text-xs" style={{ color: 'var(--sat-faint)' }}>
                  {l.conversationIds.length} discussion{l.conversationIds.length > 1 ? 's' : ''}
                </span>
              </span>
              <span className="w-6 h-6 rounded-full flex items-center justify-center border-2 transition"
                style={{ background: on ? 'var(--sat-accent)' : 'transparent', borderColor: on ? 'var(--sat-accent)' : 'var(--sat-border-2)', color: '#fff' }}>
                {on && <Check size={14} strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

/** « Ajouter au groupe » : groupes que j'administre et dont le contact ne fait pas partie. */
export function AddToGroupDialog({ contactId, contactName, currentUserId, onClose }: {
  contactId: string; contactName: string; currentUserId: string; onClose: () => void;
}) {
  const conversations = useChatStore((s) => s.conversations);
  const patchConversation = useChatStore((s) => s.patchConversation);
  const [adding, setAdding] = useState<string | null>(null);
  const groups = useMemo(() => conversations.filter((c) =>
    c.type === 'GROUP'
    && c.participants.some((p) => p.user.id === currentUserId && p.role === 'ADMIN')
    && !c.participants.some((p) => p.user.id === contactId),
  ), [conversations, currentUserId, contactId]);

  const add = async (conv: Conversation) => {
    setAdding(conv.id);
    try {
      const { data } = await api.post<Conversation>(`/conversations/${conv.id}/members`, { memberIds: [contactId] });
      if (data?.participants) patchConversation(conv.id, { participants: data.participants });
      toast(`${contactName} a été ajouté à « ${conv.name || 'Groupe'} »`, 'success');
      onClose();
    } catch (err) {
      toast(apiErrorMessage(err, 'Ajout impossible'), 'error');
    } finally { setAdding(null); }
  };

  return (
    <Modal icon={<UserPlus size={18} />} title="Ajouter au groupe"
      subtitle={`Choisis un groupe où ajouter ${contactName}.`} onClose={onClose}>
      {groups.length === 0 ? (
        <p className="text-sm text-center py-6" style={{ color: 'var(--sat-muted)' }}>
          Aucun groupe disponible. Tu dois être administrateur du groupe, et {contactName} ne doit pas déjà en faire partie.
        </p>
      ) : (
        <div className="-mx-2 space-y-0.5">
          {groups.map((g) => (
            <button key={g.id} onClick={() => add(g)} disabled={!!adding}
              className="w-full flex items-center gap-3 px-2 py-2.5 rounded-2xl hover:bg-[var(--sat-hover)] transition text-left disabled:opacity-60">
              <GroupAvatar conv={g} />
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-medium truncate">{g.name || 'Groupe'}</span>
                <span className="block text-xs" style={{ color: 'var(--sat-faint)' }}>{g.participants.length} membres</span>
              </span>
              {adding === g.id ? <Spinner size={14} /> : <Plus size={18} style={{ color: 'var(--sat-accent)' }} />}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

export function GroupAvatar({ conv, size = 40 }: { conv: { name?: string | null; image?: string | null }; size?: number }) {
  return (
    <span className="rounded-full flex items-center justify-center overflow-hidden flex-shrink-0 text-white text-sm font-bold"
      style={{ width: size, height: size, background: 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))' }}>
      {conv.image
        ? <img src={mediaUrl(conv.image)} alt="" className="w-full h-full object-cover" />
        : conv.name ? conv.name.charAt(0).toUpperCase() : <Users size={size * 0.45} />}
    </span>
  );
}
