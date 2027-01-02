'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage, ChatUser, Conversation } from '@/store/chatStore';
import { Avatar } from '@/components/ui/Avatar';
import { mediaUrl } from '@/lib/media';
import { toast } from '@/components/ui/Toast';
import { CheckIcon, CloseIcon, ForwardIcon, SearchIcon } from '@/components/ui/Icons';

/** Même limite que le serveur (MessagesService.MAX_FORWARD_TARGETS). */
export const MAX_FORWARD_TARGETS = 5;

interface Props {
  message: ChatMessage;
  conversations: Conversation[];
  getOtherUser: (conv: Conversation) => ChatUser | null;
  getTitle: (conv: Conversation) => string;
  socket: Socket | null;
  onClose: () => void;
}

/** Aperçu court du message transféré (texte, ou type de pièce jointe). */
export function messageSummary(m: ChatMessage) {
  if (m.content) return m.content;
  if (m.fileType?.startsWith('image/')) return 'Photo';
  if (m.fileType?.startsWith('video/')) return 'Vidéo';
  if (m.fileType?.startsWith('audio/')) return 'Message vocal';
  return m.fileName || 'Fichier';
}

/** Choix des discussions vers lesquelles transférer un message (cinq au plus). */
export function ForwardDialog({ message, conversations, getOtherUser, getTitle, socket, onClose }: Props) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? conversations.filter((c) => getTitle(c).toLowerCase().includes(q)) : conversations;
  }, [conversations, getTitle, search]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_FORWARD_TARGETS) {
        toast(`Tu peux transférer vers ${MAX_FORWARD_TARGETS} discussions au maximum`, 'info');
        return prev;
      }
      return [...prev, id];
    });

  const send = () => {
    if (!socket?.connected) { toast('Connexion temps réel indisponible', 'error'); return; }
    if (!selected.length || sending) return;
    setSending(true);
    socket.timeout(10000).emit(
      'forward_message',
      { messageId: message.id, conversationIds: selected },
      (err: Error | null, res?: { status?: string; message?: string; count?: number }) => {
        setSending(false);
        if (err) { toast("Le serveur n'a pas répondu", 'error'); return; }
        if (res?.status === 'error') { toast(res.message || 'Transfert impossible', 'error'); return; }
        toast(selected.length > 1 ? `Message transféré dans ${selected.length} discussions` : 'Message transféré', 'success');
        onClose();
      },
    );
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Transférer le message"
      className="modal modal-open fixed inset-0 z-[9998] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}>
      <div className="modal-box w-full max-w-sm rounded-2xl p-0 shadow-2xl flex flex-col max-h-[80vh]"
        style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-4 pt-4 pb-2">
          <p className="flex-1 text-sm font-bold" style={{ color: 'var(--sat-text)' }}>Transférer le message</p>
          <button aria-label="Fermer" onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ color: 'var(--sat-muted)' }}>
            <CloseIcon size={16} />
          </button>
        </div>

        {/* Aperçu du message */}
        <div className="mx-4 mb-3 px-3 py-2 rounded-lg text-xs truncate"
          style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)', borderLeft: '2px solid var(--sat-accent)' }}>
          {messageSummary(message)}
        </div>

        <div className="mx-4 mb-2 flex items-center gap-2 px-3 h-9 rounded-lg"
          style={{ background: 'var(--sat-main)', border: '1px solid var(--sat-border-2)' }}>
          <SearchIcon size={14} style={{ color: 'var(--sat-faint)' }} />
          <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une discussion"
            aria-label="Rechercher une discussion"
            className="flex-1 bg-transparent text-sm focus:outline-none" style={{ color: 'var(--sat-text)' }} />
        </div>

        <ul className="flex-1 overflow-y-auto px-2 pb-2 min-h-[120px]">
          {filtered.length === 0 && (
            <li className="text-center text-xs py-6" style={{ color: 'var(--sat-muted)' }}>Aucune discussion</li>
          )}
          {filtered.map((conv) => {
            const checked = selected.includes(conv.id);
            const other = getOtherUser(conv);
            return (
              <li key={conv.id}>
                <button type="button" onClick={() => toggle(conv.id)} aria-pressed={checked}
                  className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left transition hover:bg-[var(--sat-hover)]">
                  {conv.type === 'GROUP' ? (
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold overflow-hidden flex-shrink-0 text-white"
                      style={{ background: 'linear-gradient(135deg,var(--sat-accent),var(--sat-accent2))' }}>
                      {conv.image
                        ? <img src={mediaUrl(conv.image)} className="w-full h-full object-cover" alt="" />
                        : getTitle(conv).charAt(0).toUpperCase()}
                    </div>
                  ) : (
                    <Avatar user={other || {}} size="xs" className="w-8 h-8 flex-shrink-0" />
                  )}
                  <span className="flex-1 min-w-0 truncate text-sm" style={{ color: 'var(--sat-text)' }}>{getTitle(conv)}</span>
                  <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                    style={checked
                      ? { background: 'var(--sat-accent)', color: '#fff' }
                      : { border: '1.5px solid var(--sat-border-2)' }}>
                    {checked && <CheckIcon size={12} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-2 px-4 py-3" style={{ borderTop: '1px solid var(--sat-border)' }}>
          <span className="flex-1 text-xs" style={{ color: 'var(--sat-muted)' }}>
            {selected.length ? `${selected.length} sélectionnée${selected.length > 1 ? 's' : ''}` : `Jusqu'à ${MAX_FORWARD_TARGETS} discussions`}
          </span>
          <button onClick={send} disabled={!selected.length || sending}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 transition hover:opacity-90 disabled:opacity-40"
            style={{ background: 'var(--sat-accent)' }}>
            <ForwardIcon size={14} />
            {sending ? 'Envoi…' : 'Transférer'}
          </button>
        </div>
      </div>
    </div>
  );
}
