'use client';

import { createPortal } from 'react-dom';
import { useEffect, useMemo, useState } from 'react';
import { Check, Search, Send, Users, X } from 'lucide-react';
import { api } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { toast } from '@/components/ui/Toast';
import { apiErrorMessage } from '@/lib/errors';
import type { Conversation } from '@/store/chatStore';

/**
 * Envoyer une carte de contact dans une ou plusieurs discussions Saturn : la
 * sienne, ou celle d'un ami (`contact`, depuis sa fiche « Partager le contact »).
 */
export function SendProfileModal({ meId, onClose, contact }: {
  meId: string;
  onClose: () => void;
  contact?: { id: string; name: string };
}) {
  const contactId = contact?.id;
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api.get<Conversation[]>('/conversations')
      .then((res) => setConversations(res.data.filter((c) =>
        (c.type === 'DM' || c.type === 'GROUP')
        // Inutile d'envoyer sa propre carte à la personne elle-même
        && !(contactId && c.type === 'DM' && c.participants.some((p) => p.user.id === contactId)))))
      .catch((err) => {
        setConversations([]);
        toast(apiErrorMessage(err, 'Chargement des discussions impossible'), 'error');
      });
  }, [contactId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rows = useMemo(() => {
    const list = (conversations ?? []).map((c) => {
      const other = c.participants.find((p) => p.user.id !== meId)?.user;
      const title = c.type === 'GROUP' ? c.name || 'Groupe' : other?.nickname || other?.email?.split('@')[0] || 'Discussion';
      return { c, other, title };
    });
    const q = query.trim().toLowerCase();
    return q ? list.filter((r) => r.title.toLowerCase().includes(q)) : list;
  }, [conversations, meId, query]);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 20 ? p : [...p, id]));

  const send = async () => {
    setSending(true);
    try {
      const { data } = await api.post<{ sent: number }>('/profile-share/send', { conversationIds: picked, userId: contact?.id });
      const what = contact ? `Contact ${contact.name} partagé` : 'Profil envoyé';
      toast(data.sent > 1 ? `${what} dans ${data.sent} discussions` : what, 'success');
      onClose();
    } catch (err) {
      toast(apiErrorMessage(err, 'Envoi impossible'), 'error');
    } finally {
      setSending(false);
    }
  };

  // Portail : un parent animé (transform) piègerait `fixed` dans le panneau
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60" onClick={onClose} role="dialog" aria-modal="true" aria-label={contact ? 'Partager le contact' : 'Envoyer mon profil'}>
      <div
        className="w-full sm:max-w-md max-h-[85dvh] flex flex-col bg-[var(--sat-surface)] text-[var(--sat-text)] rounded-t-3xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5">
          <h3 className="text-lg font-extrabold">{contact ? 'Partager le contact' : 'Envoyer mon profil'}</h3>
          <button onClick={onClose} aria-label="Fermer" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--sat-hover)] transition">
            <X size={20} />
          </button>
        </div>
        <p className="px-5 text-sm text-[var(--sat-muted)] mt-1">
          {contact
            ? `La carte de ${contact.name} apparaîtra dans les discussions choisies : on pourra l’ajouter en ami d’un clic.`
            : 'Ta carte de contact apparaîtra dans les discussions choisies.'}
        </p>

        <div className="px-5 mt-3">
          <div className="flex items-center gap-2 px-3 rounded-2xl bg-[var(--sat-hover)] border border-[var(--sat-border-2)] focus-within:border-[var(--sat-accent)]">
            <Search size={16} className="text-[var(--sat-muted)]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher" className="w-full bg-transparent py-2.5 text-sm focus:outline-none placeholder-[var(--sat-faint)]" />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3">
          {conversations === null ? (
            <p className="text-sm text-[var(--sat-muted)] px-2 py-6 text-center">Chargement…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-[var(--sat-muted)] px-2 py-6 text-center">Aucune discussion.</p>
          ) : rows.map(({ c, other, title }) => {
            const on = picked.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => toggle(c.id)}
                className="w-full flex items-center gap-3 px-2 py-2 rounded-2xl hover:bg-[var(--sat-hover)] transition text-left"
              >
                {c.type === 'GROUP' ? (
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--sat-hover)] text-[var(--sat-accent)] flex-shrink-0"><Users size={18} /></div>
                ) : (
                  <Avatar user={other ?? { nickname: title }} size="md" className="text-white" />
                )}
                <span className="flex-1 min-w-0 truncate text-[15px] font-medium">{title}</span>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center border-2 transition ${on ? 'bg-[var(--sat-accent)] border-[var(--sat-accent)] text-white' : 'border-[var(--sat-border-2)]'}`}>
                  {on && <Check size={14} strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-[var(--sat-border)]">
          <button
            onClick={send}
            disabled={!picked.length || sending}
            className="w-full mt-3 flex items-center justify-center gap-2 py-3 rounded-2xl bg-[var(--sat-accent)] hover:bg-[var(--sat-accent2)] text-white text-sm font-semibold disabled:opacity-50 transition"
          >
            <Send size={16} />
            {sending ? 'Envoi…' : picked.length > 1 ? `Envoyer dans ${picked.length} discussions` : 'Envoyer'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
