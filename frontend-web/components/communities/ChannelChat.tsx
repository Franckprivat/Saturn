'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { api } from '@/lib/api';
import { useChatStore, type ChatMessage, type MessageReaction } from '@/store/chatStore';
import { Avatar } from '@/components/ui/Avatar';
import dynamic from 'next/dynamic';
import { MessagesSkeleton } from '@/components/ui/Skeletons';
import { FilePreview } from '@/components/media/FilePreview';
import { ImageSendModal, type UploadedFileInfo } from '@/components/media/ImageSendModal';
import { DeleteMessageDialog } from '@/components/chat/DeleteMessageDialog';
import { getHiddenMessageIds, hideMessageForMe } from '@/lib/hiddenMessages';
import { toast } from '@/components/ui/Toast';
import { SmileyIcon, ReplyIcon, EditIcon, TrashIcon, PaperclipIcon, SendIcon } from '@/components/ui/Icons';
import { apiErrorMessage } from '@/lib/errors';
import { MobileBackButton } from '@/components/layout/MobileBackButton';
import { EmojiText } from '@/components/emoji/FluentEmoji';
import { QuickReactionBar, ReactionChip } from '@/components/emoji/Reactions';
import { Flag, Lock, Megaphone, BellOff } from 'lucide-react';
import { ReportDialog } from '@/components/moderation/ReportDialog';

// Sélecteur d'émojis Fluent : son catalogue n'est chargé qu'à l'ouverture
const EmojiPicker = dynamic(() => import('@/components/emoji/EmojiPicker').then((m) => m.EmojiPicker), { ssr: false });

function dn(u: { nickname?: string | null; email?: string | null } | null | undefined) {
  if (!u) return 'Inconnu';
  return u.nickname?.trim() || u.email?.split('@')[0] || 'Inconnu';
}
function cx(...cs: (string | false | null | undefined)[]) { return cs.filter(Boolean).join(' '); }

// Noms des membres : nuances d'ambre et de brun, toutes lisibles sur le fond clair
const MEMBER_COLORS = ['#9D5A14', '#7A4410', '#AB4F31', '#8A6A3B', '#6B512C', '#843E26'];
function colorFor(id: string) {
  let h = 0;
  for (const ch of id || '') h = ((h << 5) - h) + ch.charCodeAt(0);
  return MEMBER_COLORS[Math.abs(h) % MEMBER_COLORS.length];
}

interface ChannelChatProps {
  conversationId: string;
  channelName: string;
  socket: Socket | null;
  currentUser: { id: string } | null;
  // Téléphone : retour à la liste des salons
  onBack?: () => void;
  /** Sujet affiché sous le nom */
  topic?: string | null;
  /** Salon d'annonces */
  announcement?: boolean;
  /** Pourquoi l'écriture est fermée (annonces, sourdine) ; null = ouverte */
  readOnlyReason?: 'announcement' | 'muted' | null;
  mutedUntil?: string | null;
  /** Modérateur (et +) : peut supprimer les messages des autres pour tous */
  canModerate?: boolean;
  communityId?: string;
  /** Clic sur un auteur : ouvre sa fiche de membre */
  onOpenMember?: (userId: string) => void;
}

export function ChannelChat({ conversationId, channelName, socket, currentUser, onBack, topic, announcement, readOnlyReason, mutedUntil, canModerate, communityId, onOpenMember }: ChannelChatProps) {
  const [reportTarget, setReportTarget] = useState<ChatMessage | null>(null);
  const { messagesByConversationId, paginationByConversationId, setMessages, prependMessages } = useChatStore();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [reactionPicker, setReactionPicker] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Suppression : pour moi (masquage local) / pour tous
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (currentUser?.id) setHiddenIds(getHiddenMessageIds(currentUser.id));
  }, [currentUser]);

  const messages = useMemo(
    () => (messagesByConversationId[conversationId] ?? []).filter((m) => !hiddenIds.has(m.id)),
    [messagesByConversationId, conversationId, hiddenIds],
  );

  useEffect(() => {
    if (!conversationId) return;
    setLoading(true);
    api.get(`/conversations/${conversationId}/messages`)
      .then((res) => setMessages(conversationId, res.data.messages, {
        nextCursor: res.data.nextCursor ?? null,
        hasMore: res.data.hasMore ?? false,
      }))
      .catch((err) => toast(apiErrorMessage(err, 'Chargement des messages impossible'), 'error'))
      .finally(() => setLoading(false));
  }, [conversationId]);

  const loadOlder = async () => {
    const pagination = paginationByConversationId[conversationId];
    if (!pagination?.hasMore || !pagination.nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await api.get(`/conversations/${conversationId}/messages`, {
        params: { cursor: pagination.nextCursor },
      });
      prependMessages(conversationId, res.data.messages ?? [], {
        nextCursor: res.data.nextCursor ?? null,
        hasMore: res.data.hasMore ?? false,
      });
    } catch { /* silencieux */ }
    finally { setLoadingMore(false); }
  };

  useEffect(() => {
    if (!socket || !conversationId) return;
    socket.emit('join_conversation', { conversationId });
  }, [socket, conversationId]);

  // Auto-scroll seulement pour les nouveaux messages (pas l'historique chargé en haut)
  const lastMessageId = messages[messages.length - 1]?.id;
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [lastMessageId, conversationId]);

  // ── Envoi : le serveur répond dans l'accusé (refus : { status: 'error', message }) ──
  // Renvoie null si le message est parti, sinon la raison à afficher.
  // (Même fonctionnement que les discussions : components/chat/ChatComposer.tsx)
  const emitMessage = (payload: Record<string, unknown>) =>
    new Promise<string | null>((resolve) => {
      if (!socket?.connected) { resolve('Connexion perdue, réessaie dans un instant'); return; }
      socket.timeout(8000).emit('send_message', { conversationId, ...payload },
        (err: Error | null, res?: { status?: string; message?: string }) => {
          // Délai dépassé : le serveur a pu enregistrer le message malgré tout
          if (err) resolve(payload.clientId
            ? 'Pas de confirmation du serveur : ton message est peut-être parti. Tu peux le renvoyer, il ne sera pas envoyé deux fois.'
            : 'Pas de confirmation du serveur : le fichier est peut-être parti. Vérifie avant de le renvoyer.');
          else resolve(res?.status === 'error' ? res.message || 'Message non envoyé' : null);
        });
    });

  // Clé d'envoi : la même pour chaque nouvel essai d'un même message, afin que
  // le serveur ne le crée pas deux fois si sa première réponse est arrivée trop tard
  const pendingSendRef = useRef<{ key: string; clientId: string } | null>(null);
  const clientIdFor = (key: string) => {
    if (pendingSendRef.current?.key !== key) {
      pendingSendRef.current = {
        key,
        clientId: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      };
    }
    return pendingSendRef.current.clientId;
  };
  const sendingRef = useRef(false);

  const send = async () => {
    const t = text.trim();
    if (!socket || !t || sendingRef.current) return;
    sendingRef.current = true;
    const payload = { content: t, ...(replyTo ? { replyToId: replyTo.id } : {}) };
    const refused = await emitMessage({ ...payload, clientId: clientIdFor(JSON.stringify([conversationId, payload])) });
    sendingRef.current = false;
    // Refusé (sourdine, salon d'annonces, trop long…) : le texte reste dans le champ
    if (refused) { toast(refused, 'error'); return; }
    pendingSendRef.current = null;
    // Vider seulement si le champ contient encore ce message (on a pu retaper entre-temps)
    setText((current) => (current.trim() === t ? '' : current));
    setReplyTo(null);
  };

  const [pendingImage, setPendingImage] = useState<File | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !socket) return;
    // Image → prévisualisation avec compression + légende
    if (file.type.startsWith('image/')) { setPendingImage(file); return; }
    if (file.size > 50 * 1024 * 1024) { toast('Fichier trop lourd (50 Mo max)', 'error'); return; }
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post('/upload', form);
      const refused = await emitMessage({ content: '', fileUrl: res.data.url, fileName: res.data.name, fileType: res.data.type });
      if (refused) toast(refused, 'error');
    } catch { toast('Erreur upload', 'error'); }
  };

  const sendUploadedImage = async (up: UploadedFileInfo, caption: string) => {
    if (!socket) return;
    const refused = await emitMessage({
      content: caption,
      fileUrl: up.url,
      fileName: up.name,
      fileType: up.type,
      ...(replyTo ? { replyToId: replyTo.id } : {}),
    });
    if (refused) { toast(refused, 'error'); return; }
    setReplyTo(null);
  };

  const submitEdit = () => {
    if (!socket || !editingId || !editContent.trim()) return;
    socket.emit('edit_message', { messageId: editingId, content: editContent.trim() });
    setEditingId(null);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0" style={{ background: 'var(--sat-main)' }}>
      {/* Header */}
      <div className="h-14 md:h-12 pl-3 pr-14 md:px-4 flex items-center gap-2 flex-shrink-0" style={{ borderBottom: '1px solid var(--sat-border)' }}>
        {onBack && <MobileBackButton onClick={onBack} label="Retour aux salons" />}
        {announcement
          ? <Megaphone size={17} style={{ color: 'var(--sat-faint)' }} className="flex-shrink-0" />
          : <span className="text-lg" style={{ color: 'var(--sat-faint)' }}>#</span>}
        <span className="font-bold text-[15px] truncate flex-shrink-0 max-w-[50%]" style={{ color: 'var(--sat-text)' }}>{channelName}</span>
        {topic && (
          <>
            <span className="hidden sm:block w-px h-5 mx-2 flex-shrink-0" style={{ background: 'var(--sat-border-2)' }} />
            <span className="hidden sm:block text-sm truncate" style={{ color: 'var(--sat-muted)' }} title={topic}>{topic}</span>
          </>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-2 md:px-4 py-4 space-y-0.5">
        {loading && <MessagesSkeleton />}
        {!loading && paginationByConversationId[conversationId]?.hasMore && (
          <div className="flex justify-center pb-2">
            <button onClick={loadOlder} disabled={loadingMore}
              className="px-4 py-1.5 rounded-full text-xs font-semibold transition disabled:opacity-50"
              style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-muted)' }}>
              {loadingMore ? 'Chargement…' : '↑ Afficher les messages précédents'}
            </button>
          </div>
        )}
        {!loading && messages.length === 0 && (
          <div className="text-center py-16">
            <div className="w-16 h-16 rounded-2xl mx-auto mb-3 flex items-center justify-center text-3xl" style={{ background: 'var(--sat-surface)' }}>#</div>
            <p className="font-bold" style={{ color: 'var(--sat-text)' }}>Bienvenue sur #{channelName}</p>
            <p className="text-sm" style={{ color: 'var(--sat-muted)' }}>C&apos;est le début de ce salon.</p>
          </div>
        )}

        {messages.map((msg, i) => {
          if (msg.type === 'SYSTEM') {
            return (
              <div key={msg.id} className="flex items-center justify-center gap-2 my-2">
                <span className="h-px flex-1" style={{ background: 'var(--sat-border)' }} />
                <span className="text-[11px] px-3 py-1 rounded-full" style={{ color: 'var(--sat-muted)', background: 'var(--sat-hover)' }}>
                  <strong style={{ color: 'var(--sat-text)' }}>{dn(msg.sender)}</strong> {msg.content}
                </span>
                <span className="h-px flex-1" style={{ background: 'var(--sat-border)' }} />
              </div>
            );
          }
          const isMe = msg.sender.id === currentUser?.id;
          const isDeleted = !!msg.deletedAt;
          const isEditing = editingId === msg.id;
          const prev = messages[i - 1] as ChatMessage | undefined;
          const grouped = prev?.type !== 'SYSTEM' && prev?.sender?.id === msg.sender.id && new Date(msg.createdAt).getTime() - new Date(prev?.createdAt ?? 0).getTime() < 300000;
          const reactionGroups: Record<string, MessageReaction[]> = {};
          for (const r of (msg.reactions || [])) { (reactionGroups[r.emoji] ??= []).push(r); }

          return (
            <div key={msg.id} className={cx('flex gap-3 px-2 py-0.5 rounded-lg group relative', grouped ? '' : 'mt-3')}
              onMouseEnter={() => setHovered(msg.id)}
              onMouseLeave={() => { setHovered(null); if (reactionPicker === msg.id) setReactionPicker(null); }}
              style={{ background: hovered === msg.id ? 'var(--sat-hover)' : 'transparent' }}>
              <div className="w-10 flex-shrink-0">
                {!grouped ? (
                  <button onClick={() => onOpenMember?.(msg.sender.id)} className="rounded-full transition hover:opacity-85" aria-label={`Fiche de ${dn(msg.sender)}`}>
                    <Avatar user={msg.sender} size="sm" className="w-10 h-10" />
                  </button>
                ) : <div className="w-10" />}
              </div>
              <div className="flex-1 min-w-0">
                {!grouped && (
                  <div className="flex items-baseline gap-2">
                    <button onClick={() => onOpenMember?.(msg.sender.id)} className="font-bold text-sm hover:underline" style={{ color: colorFor(msg.sender.id) }}>{dn(msg.sender)}</button>
                    <span className="text-[10px]" style={{ color: 'var(--sat-faint)' }}>
                      {new Date(msg.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                )}
                {msg.replyTo && !isDeleted && (
                  <div className="flex items-center gap-1.5 text-[11px] mb-0.5 pl-2" style={{ color: 'var(--sat-muted)', borderLeft: '2px solid var(--sat-border-2)' }}>
                    <strong style={{ color: colorFor(msg.replyTo.sender?.id || '') }}>{dn(msg.replyTo.sender)}</strong>
                    <span className="truncate">{msg.replyTo.deletedAt ? 'message supprimé' : msg.replyTo.content || 'fichier'}</span>
                  </div>
                )}
                {isEditing ? (
                  <div className="flex items-center gap-2">
                    <input autoFocus value={editContent} onChange={(e) => setEditContent(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') submitEdit(); if (e.key === 'Escape') setEditingId(null); }}
                      className="flex-1 px-3 py-1.5 rounded-lg text-sm focus:outline-none"
                      style={{ background: 'var(--sat-surface)', border: '1.5px solid var(--sat-accent)', color: 'var(--sat-text)' }} />
                    <button aria-label="Valider la modification" onClick={submitEdit} className="text-xs font-bold" style={{ color: 'var(--sat-accent)' }}>✓</button>
                    <button aria-label="Annuler la modification" onClick={() => setEditingId(null)} className="text-xs" style={{ color: 'var(--sat-muted)' }}>✕</button>
                  </div>
                ) : isDeleted ? (
                  <p className="text-sm italic" style={{ color: 'var(--sat-faint)' }}>Message supprimé</p>
                ) : msg.fileUrl ? (
                  <div className="py-1 space-y-1">
                    <FilePreview url={msg.fileUrl} name={msg.fileName || ''} type={msg.fileType || ''} maxWidth={260} />
                    {/* Jamais de légende pour un vocal : le lecteur EST le message */}
                    {msg.content && !msg.fileType?.startsWith('audio/') && (
                      <p className="text-sm leading-relaxed break-words" style={{ color: 'var(--sat-text)' }}><EmojiText text={msg.content} jumbo={false} /></p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed break-words" style={{ color: 'var(--sat-text)' }}>
                    <EmojiText text={msg.content} />
                    {msg.editedAt && <span className="text-[10px] ml-1.5" style={{ color: 'var(--sat-faint)' }}>(modifié)</span>}
                  </p>
                )}

                {Object.keys(reactionGroups).length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {Object.entries(reactionGroups).map(([emoji, users]) => {
                      const mine = users.some((u) => u.userId === currentUser?.id);
                      return (
                        <ReactionChip key={emoji} emoji={emoji} count={users.length} mine={mine}
                          onClick={() => socket?.emit('add_reaction', { messageId: msg.id, emoji })}
                          title={users.map((u) => u.user?.nickname || u.user?.email || '').join(', ')} />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Menu */}
              {hovered === msg.id && !isDeleted && !isEditing && (
                <div className="absolute -top-3 right-3 flex items-center gap-0.5 rounded-lg px-1 py-0.5 shadow-md z-10"
                  style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
                  <div className="relative">
                    <button onClick={() => setReactionPicker(reactionPicker === msg.id ? null : msg.id)} className="w-7 h-7 rounded hover:bg-[var(--sat-hover)] flex items-center justify-center" style={{ color: 'var(--sat-muted)' }} title="Réagir"><SmileyIcon size={15} /></button>
                    {reactionPicker === msg.id && (
                      <QuickReactionBar
                        onPick={(e) => { socket?.emit('add_reaction', { messageId: msg.id, emoji: e }); setReactionPicker(null); }}
                        className="absolute bottom-8 right-0 flex gap-0.5 p-1 rounded-xl shadow-xl z-30 sat-emoji-picker"
                        style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }} />
                    )}
                  </div>
                  <button onClick={() => { setReplyTo(msg); inputRef.current?.focus(); }} className="w-7 h-7 rounded hover:bg-[var(--sat-hover)] flex items-center justify-center" style={{ color: 'var(--sat-muted)' }} title="Répondre">
                    <ReplyIcon size={14} strokeWidth={2.5} />
                  </button>
                  {isMe && (
                    <button onClick={() => { setEditingId(msg.id); setEditContent(msg.content); }} className="w-7 h-7 rounded hover:bg-[var(--sat-hover)] flex items-center justify-center" style={{ color: 'var(--sat-muted)' }} title="Modifier">
                      <EditIcon size={13} strokeWidth={2.5} />
                    </button>
                  )}
                  {!isMe && (
                    <button onClick={() => setReportTarget(msg)} className="w-7 h-7 rounded hover:bg-[var(--sat-hover)] flex items-center justify-center" style={{ color: 'var(--sat-muted)' }} title="Signaler">
                      <Flag size={13} strokeWidth={2.4} />
                    </button>
                  )}
                  <button onClick={() => setDeleteTarget(msg)} className="w-7 h-7 rounded flex items-center justify-center" style={{ color: isMe || canModerate ? '#B3261E' : 'var(--sat-muted)' }} title="Supprimer">
                    <TrashIcon size={13} strokeWidth={2.5} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Prévisualisation d'image avant envoi */}
      {pendingImage && (
        <ImageSendModal file={pendingImage} onSend={sendUploadedImage} onClose={() => setPendingImage(null)} />
      )}

      {/* Dialogue de suppression */}
      {deleteTarget && (
        <DeleteMessageDialog
          canDeleteForAll={deleteTarget.sender?.id === currentUser?.id || !!canModerate}
          onDeleteForMe={() => { if (currentUser?.id) setHiddenIds(hideMessageForMe(currentUser.id, deleteTarget.id)); }}
          onDeleteForAll={() => socket?.emit('delete_message', { messageId: deleteTarget.id })}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {reportTarget && (
        <ReportDialog
          target={{ type: 'MESSAGE', label: `le message de ${dn(reportTarget.sender)}`, messageId: reportTarget.id, communityId }}
          onClose={() => setReportTarget(null)} />
      )}

      {/* Écriture fermée : salon d'annonces ou sourdine */}
      {readOnlyReason ? (
        <div className="px-3 md:px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-5 flex-shrink-0">
          <div className="flex items-center justify-center gap-2.5 px-5 py-4 rounded-2xl text-sm"
            style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border)', color: 'var(--sat-muted)' }}>
            {readOnlyReason === 'muted' ? <BellOff size={17} /> : <Lock size={17} />}
            {readOnlyReason === 'muted'
              ? `L’équipe t’a rendu muet${mutedUntil ? ` jusqu’à ${new Date(mutedUntil).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}.`
              : 'Seule l’équipe de la communauté peut écrire dans ce salon.'}
          </div>
        </div>
      ) : (
      <div className="px-2 md:px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:pb-5 pt-0 flex-shrink-0">
        {replyTo && (
          <div className="flex items-center gap-2 px-3 py-1.5 mb-1.5 rounded-t-xl text-xs" style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)' }}>
            Réponse à <strong style={{ color: 'var(--sat-text)' }}>{dn(replyTo.sender)}</strong>
            <button aria-label="Annuler la réponse" onClick={() => setReplyTo(null)} className="ml-auto">✕</button>
          </div>
        )}
        <div className="flex items-center gap-1 px-3 rounded-xl" style={{ background: 'var(--sat-surface)', border: '1.5px solid var(--sat-border-2)' }}>
          <button onClick={() => fileRef.current?.click()} className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ color: 'var(--sat-faint)' }} title="Joindre">
            <PaperclipIcon size={18} />
          </button>
          <input ref={fileRef} type="file" className="hidden" onChange={handleFile} />
          <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { void send(); setShowEmoji(false); } }}
            placeholder={`Envoyer un message dans #${channelName}`}
            className="flex-1 min-w-0 py-3 text-sm bg-transparent focus:outline-none" style={{ color: 'var(--sat-text)' }} />
          <div className="relative">
            <button aria-label="Insérer un emoji" onClick={() => setShowEmoji((v) => !v)} className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ color: 'var(--sat-faint)' }}><SmileyIcon size={19} /></button>
            {showEmoji && <EmojiPicker onSelect={(e) => setText((m) => m + e)} onClose={() => setShowEmoji(false)} keepOpen />}
          </div>
          <button aria-label="Envoyer" onClick={() => void send()} disabled={!text.trim()} className="w-8 h-8 rounded-lg flex items-center justify-center transition"
            style={{ background: text.trim() ? 'var(--sat-accent)' : 'var(--sat-hover)', color: text.trim() ? '#fff' : 'var(--sat-faint)' }}>
            <SendIcon size={14} />
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
