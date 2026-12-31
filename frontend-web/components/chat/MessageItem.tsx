'use client';

import { useState } from 'react';
import type { ChatMessage, Conversation, MessageReaction } from '@/store/chatStore';
import { ProfileCard } from '@/components/chat/ProfileCard';
import { Avatar } from '@/components/Avatar';
import { FilePreview } from '@/components/media/FilePreview';
import { EditIcon, EyeOffIcon, ReadReceipt, ReplyIcon, SmileyIcon, TrashIcon } from '@/components/Icons';
import { bubbleGradient, type ConvPrefs } from '@/lib/convPrefs';
import { CommunityInviteCard } from './CommunityInviteCard';
import { cx, QUICK_REACTIONS } from './utils';

interface Props {
  msg: ChatMessage;
  prevMsg?: ChatMessage;
  nextMsg?: ChatMessage;
  currentUserId?: string;
  currentConv?: Conversation;
  aliasMap: Record<string, string>;
  convPrefs: ConvPrefs;
  isEditing: boolean;
  editContent: string;
  setEditContent: (value: string) => void;
  setEditingId: (id: string | null) => void;
  submitEdit: () => void;
  reactionPicker: string | null;
  setReactionPicker: (id: string | null) => void;
  toggleReaction: (messageId: string, emoji: string) => void;
  onReply: (msg: ChatMessage) => void;
  setDeleteTarget: (msg: ChatMessage) => void;
}

// Un message de la conversation : bulle, actions au survol, réactions, accusés
export function MessageItem({
  msg, prevMsg, nextMsg, currentUserId, currentConv, aliasMap, convPrefs,
  isEditing, editContent, setEditContent, setEditingId, submitEdit,
  reactionPicker, setReactionPicker, toggleReaction, onReply, setDeleteTarget,
}: Props) {
// Téléphone (pas de survol) : un appui sur la bulle affiche les actions
const [showActions, setShowActions] = useState(false);
if (msg.type === 'SYSTEM') {
  return (
    <div className="flex items-center justify-center gap-2 my-2">
      <span className="h-px flex-1" style={{ background: 'var(--sat-border)' }} />
      <span className="text-[11px] px-3 py-1 rounded-full" style={{ color: 'var(--sat-muted)', background: 'var(--sat-hover)' }}>
        <strong style={{ color: 'var(--sat-text)' }}>{msg.sender?.nickname || msg.sender?.email?.split('@')[0] || '?'}</strong> {msg.content}
      </span>
      <span className="h-px flex-1" style={{ background: 'var(--sat-border)' }} />
    </div>
  );
}

const isMe = msg.sender.id === currentUserId;
const isDeleted = !!msg.deletedAt;
const samePrev = prevMsg?.type !== 'SYSTEM' && prevMsg?.sender.id === msg.sender.id && new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() < 300000;
const sameNext = nextMsg?.type !== 'SYSTEM' && nextMsg?.sender.id === msg.sender.id && new Date(nextMsg.createdAt).getTime() - new Date(msg.createdAt).getTime() < 300000;

// Statuts réels façon WhatsApp :
// une seule coche : envoyé → cerclée grise distribué (arrivé chez tous) → pastille accent lu (par tous)
const others = currentConv?.participants.filter((p) => p.user.id !== currentUserId) ?? [];
const readers = new Set((msg.readBy ?? []).map((r) => r.userId));
const receivers = new Set((msg.deliveredTo ?? []).map((d) => d.userId));
const readByAll = others.length > 0 && others.every((o) => readers.has(o.user.id));
const deliveredToAll = others.length > 0 &&
  others.every((o) => receivers.has(o.user.id) || readers.has(o.user.id));

// Regroupement des réactions par emoji
const reactionGroups: Record<string, MessageReaction[]> = {};
for (const r of (msg.reactions || [])) { (reactionGroups[r.emoji] ??= []).push(r); }

return (
  <div className={cx('group/msg flex items-end gap-2', isMe ? 'justify-end' : 'justify-start', samePrev ? 'mt-0.5' : 'mt-3')}>
    {/* Avatar côté gauche (autres) */}
    {!isMe && (
      <div className="w-8 flex-shrink-0 self-end mb-0.5">
        {!sameNext ? <Avatar user={msg.sender} size="xs" className="w-8 h-8" /> : <div className="w-8 h-8" />}
      </div>
    )}

    <div className={cx('flex flex-col max-w-[80%] md:max-w-[68%]', isMe ? 'items-end' : 'items-start')}>
      {/* Nom de l'expéditeur (groupes, premiers msgs) */}
      {!isMe && !samePrev && currentConv?.type === 'GROUP' && (
        <span className="text-[11px] font-semibold px-1 mb-1" style={{ color: 'var(--sat-accent)' }}>
          {aliasMap[msg.sender.id] || msg.sender.nickname || msg.sender.email}
        </span>
      )}

      {/* Whisper badge */}
      {msg.isWhisper && !isDeleted && (
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded mb-1 flex items-center gap-1"
          style={{ background: 'rgba(160,22,217,0.15)', color: 'var(--sat-accent)' }}>
          <EyeOffIcon size={9} strokeWidth={2.5} />
          chuchoté
        </span>
      )}

      {/* Message cité (réponse) */}
      {msg.replyTo && !isDeleted && (
        <div className="flex items-center gap-1.5 text-[11px] mb-0.5 px-2 py-1 rounded-lg max-w-full"
          style={{ color: 'var(--sat-muted)', background: 'var(--sat-hover)', borderLeft: '2px solid var(--sat-accent)' }}>
          <strong style={{ color: 'var(--sat-accent)' }}>
            {msg.replyTo.sender?.nickname || msg.replyTo.sender?.email?.split('@')[0] || '?'}
          </strong>
          <span className="truncate">
            {msg.replyTo.deletedAt ? 'message supprimé' : msg.replyTo.content || 'fichier'}
          </span>
        </div>
      )}

      {/* Bulle + actions */}
      <div className={cx('flex items-center gap-1.5 min-w-0', isMe ? 'flex-row-reverse' : 'flex-row')}
        onClick={() => setShowActions((v) => !v)}>
        {/* Bulle */}
        {isDeleted ? (
          <div className="px-3.5 py-2 text-sm italic flex items-center gap-1.5"
            style={{ background: 'var(--sat-hover)', borderRadius: 18, color: 'var(--sat-faint)', border: '1px solid var(--sat-border-2)' }}>
            Message supprimé
          </div>
        ) : isEditing ? (
          <div className="flex items-center gap-2" style={{ minWidth: 'min(220px, 60vw)' }} onClick={(e) => e.stopPropagation()}>
            <input autoFocus value={editContent} onChange={(e) => setEditContent(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') submitEdit(); if (e.key === 'Escape') setEditingId(null); }}
              className="flex-1 px-3 py-1.5 rounded-xl text-sm focus:outline-none"
              style={{ background: 'var(--sat-surface)', border: '1.5px solid var(--sat-accent)', color: 'var(--sat-text)' }} />
            <button aria-label="Valider la modification" onClick={submitEdit} className="text-xs font-bold" style={{ color: 'var(--sat-accent)' }}>✓</button>
            <button aria-label="Annuler la modification" onClick={() => setEditingId(null)} className="text-xs" style={{ color: 'var(--sat-muted)' }}>✕</button>
          </div>
        ) : msg.type === 'INVITE' || msg.metadata?.communityName ? (
          <CommunityInviteCard msg={msg} />
        ) : msg.type === 'PROFILE' ? (
          <ProfileCard msg={msg} mine={isMe} />
        ) : msg.fileUrl ? (
          <div className={cx('flex flex-col gap-1', isMe ? 'items-end' : 'items-start')}>
            <FilePreview url={msg.fileUrl} name={msg.fileName} type={msg.fileType} mine={isMe} />
            {/* Légende sous le média (façon WhatsApp) — jamais pour un vocal :
                le lecteur audio EST le message */}
            {msg.content && !msg.fileType?.startsWith('audio/') && (
              <div className="px-3 py-1.5 text-sm leading-relaxed break-words rounded-2xl max-w-[240px]"
                style={{
                  background: isMe
                    ? (bubbleGradient(convPrefs.bubble) ?? 'linear-gradient(135deg, var(--sat-accent), var(--sat-accent2))')
                    : 'var(--sat-surface)',
                  color: isMe ? '#fff' : 'var(--sat-text)',
                }}>
                {msg.content}
              </div>
            )}
          </div>
        ) : (
          <div
            className="px-3.5 py-2 text-sm leading-relaxed break-words shadow-sm"
            style={{
              background: isMe
                ? (bubbleGradient(convPrefs.bubble) ?? 'linear-gradient(135deg, var(--sat-accent), var(--sat-accent2))')
                : 'var(--sat-surface)',
              color: isMe ? '#fff' : 'var(--sat-text)',
              fontStyle: msg.isWhisper ? 'italic' : 'normal',
              borderTopRightRadius: isMe && samePrev ? 6 : 18,
              borderBottomRightRadius: isMe && sameNext ? 6 : 18,
              borderTopLeftRadius: !isMe && samePrev ? 6 : 18,
              borderBottomLeftRadius: !isMe && sameNext ? 6 : 18,
            }}
          >
            {msg.content}
            {msg.editedAt && (
              <span className="text-[10px] ml-1.5" style={{ color: isMe ? 'rgba(255,255,255,0.65)' : 'var(--sat-faint)' }}>(modifié)</span>
            )}
          </div>
        )}

        {/* Actions au survol : réagir / répondre / modifier / supprimer */}
        {!isDeleted && !isEditing && (
          <div className={cx(
              'transition-opacity items-center gap-0.5 flex-shrink-0 rounded-lg px-0.5 md:group-hover/msg:opacity-100',
              showActions ? 'flex' : 'hidden md:flex md:opacity-0',
            )}
            onClick={(e) => e.stopPropagation()}
            style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
            <div className="relative">
              <button onClick={() => setReactionPicker(reactionPicker === msg.id ? null : msg.id)}
                className="w-8 h-8 md:w-6 md:h-6 rounded flex items-center justify-center text-[13px]"
                style={{ color: 'var(--sat-muted)' }} title="Réagir"><SmileyIcon size={13} /></button>
              {reactionPicker === msg.id && (
                <div className={cx('absolute bottom-7 flex gap-0.5 p-1.5 rounded-xl shadow-xl z-30',
                  // Téléphone : s'ouvre vers le centre de l'écran pour ne pas déborder
                  isMe ? 'left-0 md:left-auto md:right-0' : 'right-0 md:right-auto md:left-0')}
                  style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)' }}>
                  {QUICK_REACTIONS.map((e) => (
                    <button key={e} onClick={() => toggleReaction(msg.id, e)}
                      className="w-7 h-7 rounded transition text-base">{e}</button>
                  ))}
                </div>
              )}
            </div>
            <button onClick={() => onReply(msg)}
              className="w-8 h-8 md:w-6 md:h-6 rounded flex items-center justify-center"
              style={{ color: 'var(--sat-muted)' }} title="Répondre">
              <ReplyIcon size={13} strokeWidth={2.25} />
            </button>
            {isMe && !msg.fileUrl && msg.type !== 'INVITE' && msg.type !== 'PROFILE' && (
              <button onClick={() => { setEditingId(msg.id); setEditContent(msg.content); }}
                className="w-8 h-8 md:w-6 md:h-6 rounded flex items-center justify-center"
                style={{ color: 'var(--sat-muted)' }} title="Modifier">
                <EditIcon size={12} strokeWidth={2.25} />
              </button>
            )}
            <button onClick={() => setDeleteTarget(msg)}
              className="w-8 h-8 md:w-6 md:h-6 rounded flex items-center justify-center"
              style={{ color: isMe ? '#EF4444' : 'var(--sat-muted)' }} title="Supprimer">
              <TrashIcon size={12} strokeWidth={2.25} />
            </button>
          </div>
        )}
      </div>

      {/* Réactions */}
      {Object.keys(reactionGroups).length > 0 && !isDeleted && (
        <div className={cx('flex flex-wrap gap-1 mt-1', isMe ? 'justify-end' : 'justify-start')}>
          {Object.entries(reactionGroups).map(([emoji, users]) => {
            const mine = users.some((u) => u.userId === currentUserId);
            return (
              <button key={emoji} onClick={() => toggleReaction(msg.id, emoji)}
                className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition"
                style={{
                  background: mine ? 'rgba(160,22,217,0.12)' : 'var(--sat-hover)',
                  border: `1px solid ${mine ? 'var(--sat-accent)' : 'var(--sat-border)'}`,
                }}
                title={users.map((u) => u.user?.nickname || u.user?.email || '').join(', ')}>
                {emoji} <span style={{ color: mine ? 'var(--sat-accent)' : 'var(--sat-muted)', fontWeight: 600 }}>{users.length}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Heure + accusés de lecture (dernier d'un groupe) */}
      {!sameNext && (
        <span className="text-[10px] px-1 mt-0.5 flex items-center gap-1" style={{ color: 'var(--sat-faint)' }}>
          {new Date(msg.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          {isMe && !isDeleted && (
            <ReadReceipt status={readByAll ? 'read' : deliveredToAll ? 'delivered' : 'sent'} />
          )}
        </span>
      )}
    </div>
  </div>
);

}
