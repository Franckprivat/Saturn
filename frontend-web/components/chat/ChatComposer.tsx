'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage, Conversation } from '@/store/chatStore';
import { api } from '@/lib/api';
import dynamic from 'next/dynamic';
import { ImageSendModal, type UploadedFileInfo } from '@/components/media/ImageSendModal';
import { AttachMenu } from '@/components/chat/AttachMenu';
import { PollComposer } from '@/components/chat/PollComposer';
import { ScheduleDialog, ScheduledBar, useScheduledMessages } from '@/components/chat/ScheduledMessages';
import { ClockIcon, EyeOffIcon, MicIcon, TrashIcon, SendIcon, SmileyIcon } from '@/components/ui/Icons';
import { DotsLoader } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/Toast';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { useDraftStore } from '@/store/draftStore';

// Sélecteur d'émojis Fluent : son catalogue n'est chargé qu'à l'ouverture
const EmojiPicker = dynamic(() => import('@/components/emoji/EmojiPicker').then((m) => m.EmojiPicker), { ssr: false });

// Types acceptés par le serveur (backend/src/upload/file-types.ts), hors images
const ACCEPTED_FILE_TYPES = [
  'video/mp4', 'video/webm', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4',
  'application/pdf', 'text/plain',
];

interface Props {
  socket: Socket | null;
  currentConversationId: string;
  currentConv?: Conversation;
  currentUserId?: string;
  replyTo: ChatMessage | null;
  setReplyTo: (msg: ChatMessage | null) => void;
  typingUsers: Record<string, string>;
  convPlaceholder: string;
  setError: (message: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

// Zone de saisie : texte, émojis, pièces jointes, messages vocaux et chuchotés
export function ChatComposer({
  socket, currentConversationId, currentConv, currentUserId, replyTo, setReplyTo,
  typingUsers, convPlaceholder, setError, inputRef,
}: Props) {
  const setDraft = useDraftStore((s) => s.setDraft);
  const [newMessage, setNewMessage] = useState(() => useDraftStore.getState().drafts[currentConversationId] ?? '');
  const [showEmoji, setShowEmoji] = useState(false);
  const [whisperMode, setWhisperMode] = useState(false);
  const [whisperTargets, setWhisperTargets] = useState<string[]>([]);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [pollOpen, setPollOpen] = useState(false);
  const [scheduleText, setScheduleText] = useState<string | null>(null);
  const scheduled = useScheduledMessages(currentConversationId, socket);

  // ── Sondage : envoyé par socket, l'erreur éventuelle revient dans l'accusé ──
  const sendPoll = (poll: { question: string; options: string[]; multiple: boolean }) =>
    new Promise<string | null>((resolve) => {
      if (!socket) { resolve('Connexion perdue, réessaie'); return; }
      socket.timeout(8000).emit('send_poll', { conversationId: currentConversationId, ...poll },
        (err: Error | null, res?: { status: string; message?: string }) => {
          if (err) resolve('Pas de réponse du serveur, réessaie');
          else resolve(res?.status === 'ok' ? null : res?.message ?? 'Sondage impossible');
        });
    });
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Le mode chuchoté ne suit pas d'une conversation à l'autre
  // (réinitialisé pendant le rendu, cf. « ajuster l'état quand une prop change »)
  const [whisperConvId, setWhisperConvId] = useState(currentConversationId);
  if (whisperConvId !== currentConversationId) {
    setWhisperConvId(currentConversationId);
    // Brouillon : chaque discussion retrouve le message qu'on y avait commencé
    setNewMessage(useDraftStore.getState().drafts[currentConversationId] ?? '');
    setWhisperMode(false);
    setWhisperTargets([]);
  }

  // Le texte en cours (saisie, émojis, mentions) est gardé comme brouillon
  useEffect(() => { setDraft(currentConversationId, newMessage); }, [setDraft, currentConversationId, newMessage]);

  // ── Envoi d'un message : le serveur répond dans l'accusé (refus : { status: 'error', message }) ──
  // Renvoie null si le message est parti, sinon la raison du refus.
  const emitMessage = (payload: Record<string, unknown>) =>
    new Promise<string | null>((resolve) => {
      if (!socket?.connected) { resolve('Connexion perdue, réessaie dans un instant'); return; }
      socket.timeout(8000).emit('send_message', { conversationId: currentConversationId, ...payload },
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

  // Discussion affichée, lue à la réponse du serveur (on a pu en changer entre-temps)
  const convRef = useRef(currentConversationId);
  useEffect(() => { convRef.current = currentConversationId; }, [currentConversationId]);
  const sendingRef = useRef(false);

  const sendFileMessage = async (file: { url: string; name: string; type: string }, content = '') => {
    const refused = await emitMessage({ content, fileUrl: file.url, fileName: file.name, fileType: file.type });
    if (refused) toast(refused, 'error');
  };

  const { recording, recordSeconds, startRecording, finishRecording } = useVoiceRecorder({
    onError: setError,
    onRecorded: async (blob, ext) => {
      if (!socket) return;
      try {
        const fd = new FormData();
        fd.append('file', blob, `voice-${Date.now()}.${ext}`);
        const res = await api.post('/upload', fd);
        // Pas de texte : le lecteur audio EST le message (l'aperçu de la
        // sidebar dérive « Message vocal » du type de fichier)
        await sendFileMessage(res.data);
      } catch { setError('Erreur lors de l\'envoi du vocal'); }
    },
  });

  // Pendant l'enregistrement : Entrée envoie le vocal, Échap l'annule
  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); finishRecording(false); }
      else if (e.key === 'Escape') { e.preventDefault(); finishRecording(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [recording, finishRecording]);

  // ── Typing (émis une seule fois par salve de frappe, pas à chaque touche) ──
  const handleTyping = (value: string) => {
    setNewMessage(value);
    if (!socket) return;
    if (!isTypingRef.current) {
      socket.emit('typing_start', { conversationId: currentConversationId });
      isTypingRef.current = true;
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socket.emit('typing_stop', { conversationId: currentConversationId });
      isTypingRef.current = false;
    }, 2000);
  };

  // ── Envoyer ──
  const handleSend = async () => {
    const text = newMessage.trim();
    if (!socket || !text || sendingRef.current) return;
    const convId = currentConversationId;
    sendingRef.current = true;
    const payload = {
      content: text,
      ...(whisperMode && whisperTargets.length > 0 ? { whisperTo: whisperTargets } : {}),
      ...(replyTo ? { replyToId: replyTo.id } : {}),
    };
    const refused = await emitMessage({ ...payload, clientId: clientIdFor(JSON.stringify([convId, payload])) });
    sendingRef.current = false;
    // Refusé : le texte reste dans le champ et la raison s'affiche
    if (refused) { toast(refused, 'error'); return; }
    pendingSendRef.current = null;
    if (convRef.current === convId) {
      // Vider seulement si le champ contient encore ce message (on a pu retaper entre-temps)
      setNewMessage((current) => (current.trim() === text ? '' : current));
      setReplyTo(null);
    } else if (useDraftStore.getState().drafts[convId]?.trim() === text) {
      setDraft(convId, '');
    }
    socket.emit('typing_stop', { conversationId: convId });
    isTypingRef.current = false;
  };

  // Insertion @mention
  const insertMention = (nickname: string) => {
    setNewMessage((m) => m + `@${nickname} `);
    inputRef.current?.focus();
  };

  // ── Pièce jointe ──
  const handleFile = async (file: File) => {
    if (!socket) return;
    // Image → prévisualisation avec compression + légende (façon WhatsApp)
    if (file.type.startsWith('image/')) { setPendingImage(file); return; }
    if (!ACCEPTED_FILE_TYPES.includes(file.type.split(';')[0])) {
      setError('Ce type de fichier n\'est pas pris en charge (photos, vidéos MP4/WebM, PDF, texte ou audio)');
      return;
    }
    // Même plafond que le serveur (backend/src/upload/upload.controller.ts)
    if (file.size > 50 * 1024 * 1024) { setError('Fichier trop lourd (max 50 Mo)'); return; }
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload', fd);
      await sendFileMessage(res.data);
    } catch { setError('Erreur lors de l\'envoi du fichier'); }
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

  return (
    <div className="px-2 md:px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:pb-6 pt-0 flex-shrink-0">
      {/* Messages programmés dans cette discussion */}
      <ScheduledBar items={scheduled.items} onCancel={(id) => void scheduled.cancel(id)} />

      {/* Typing indicator */}
      {Object.keys(typingUsers).length > 0 && (
        <div className="flex items-center gap-1.5 px-1 mb-1">
          <DotsLoader size={16} />
          <span className="text-xs italic" style={{ color: 'var(--sat-muted)' }}>
            <strong>{Object.values(typingUsers).join(', ')}</strong> {Object.keys(typingUsers).length > 1 ? 'écrivent' : 'écrit'}...
          </span>
        </div>
      )}


      {/* Whisper targets */}
      {currentConv?.type === 'GROUP' && whisperMode && (
        <div className="flex flex-wrap gap-1.5 px-1 mb-2">
          <span className="text-[11px] font-bold" style={{ color: 'var(--sat-accent)' }}>Visible par :</span>
          {currentConv.participants.filter((p) => p.user.id !== currentUserId).map((p) => (
            <button key={p.user.id}
              onClick={() => setWhisperTargets((prev) => prev.includes(p.user.id) ? prev.filter((x) => x !== p.user.id) : [...prev, p.user.id])}
              className="px-2 py-0.5 rounded-full text-[11px] font-medium transition"
              style={{
                background: whisperTargets.includes(p.user.id) ? 'rgba(160,22,217,0.3)' : 'var(--sat-surface)',
                border: `1px solid ${whisperTargets.includes(p.user.id) ? 'rgba(160,22,217,0.5)' : 'var(--sat-border-2)'}`,
                color: whisperTargets.includes(p.user.id) ? 'var(--sat-text)' : 'var(--sat-muted)',
              }}>
              {p.user.nickname || p.user.email}
            </button>
          ))}
        </div>
      )}

      {/* Bandeau de réponse */}
      {replyTo && (
        <div className="flex items-center gap-2 px-3 py-1.5 mb-1.5 rounded-t-xl text-xs"
          style={{ background: 'var(--sat-hover)', color: 'var(--sat-muted)', borderLeft: '2px solid var(--sat-accent)' }}>
          Réponse à <strong style={{ color: 'var(--sat-text)' }}>{replyTo.sender?.nickname || replyTo.sender?.email?.split('@')[0] || '?'}</strong>
          <span className="truncate flex-1" style={{ color: 'var(--sat-faint)' }}>
            {replyTo.content || 'fichier'}
          </span>
          <button aria-label="Annuler la réponse" onClick={() => setReplyTo(null)} className="flex-shrink-0" style={{ color: 'var(--sat-faint)' }}>✕</button>
        </div>
      )}

      {/* Barre d'enregistrement vocal (façon WhatsApp) */}
      {recording ? (
        <div className="flex items-center gap-3 rounded-lg px-3 py-2"
          style={{ background: 'var(--sat-surface)', border: '1px solid rgba(239,68,68,0.4)' }}>
          {/* Annuler */}
          <button onClick={() => finishRecording(true)} title="Annuler"
            className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition"
            style={{ color: '#B3261E', background: 'rgba(239,68,68,0.1)' }}>
            <TrashIcon size={17} />
          </button>

          {/* Indicateur + timer */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full animate-pulse flex-shrink-0" style={{ background: '#B3261E' }} />
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--sat-text)' }}>
              {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:{String(recordSeconds % 60).padStart(2, '0')}
            </span>
            {/* Pseudo-waveform animée */}
            <div className="flex items-center gap-0.5 flex-1 h-6 overflow-hidden">
              {Array.from({ length: 28 }).map((_, k) => (
                <span key={k} className="flex-1 rounded-full animate-pulse"
                  style={{
                    background: 'var(--sat-accent)',
                    height: `${20 + Math.abs(Math.sin((k + recordSeconds) * 1.3)) * 70}%`,
                    opacity: 0.5,
                    animationDelay: `${k * 40}ms`,
                  }} />
              ))}
            </div>
            <span className="hidden sm:inline text-[11px] flex-shrink-0" style={{ color: 'var(--sat-faint)' }}>Entrée pour envoyer · Échap pour annuler</span>
          </div>

          {/* Envoyer le vocal */}
          <button onClick={() => finishRecording(false)} title="Envoyer"
            className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition text-white"
            style={{ background: 'var(--sat-accent)' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--sat-accent2)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--sat-accent)')}>
            <SendIcon size={16} />
          </button>
        </div>
      ) : (
      /* Input bar — Discord style */
      <div className="relative flex items-center rounded-lg"
        style={{ background: 'var(--sat-surface)', border: whisperMode ? '1px solid rgba(160,22,217,0.4)' : '1px solid var(--sat-border-2)' }}>

        {/* Pièce jointe : menu « Photos et vidéos » / « Document » */}
        <AttachMenu onFile={handleFile} onPoll={() => setPollOpen(true)} disabled={!socket} />

        {/* Emoji — à gauche */}
        <div className="relative flex-shrink-0">
          <button onClick={() => setShowEmoji((v) => !v)} title="Émojis"
            className="w-9 h-11 flex items-center justify-center rounded transition text-lg"
            style={{ color: showEmoji ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
            onMouseEnter={(e) => { if (!showEmoji) (e.currentTarget.style.color = 'var(--sat-text)'); }}
            onMouseLeave={(e) => { if (!showEmoji) (e.currentTarget.style.color = 'var(--sat-muted)'); }}>
            <SmileyIcon size={19} />
          </button>
          {showEmoji && (
            <EmojiPicker onSelect={(e) => setNewMessage((m) => m + e)} onClose={() => setShowEmoji(false)} keepOpen />
          )}
        </div>

        {/* Input text */}
        <input ref={inputRef} type="text" value={newMessage}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { void handleSend(); setShowEmoji(false); } }}
          placeholder={whisperMode ? 'Message chuchoté…' : convPlaceholder}
          className="flex-1 py-3 text-sm bg-transparent focus:outline-none"
          style={{ color: 'var(--sat-text)', minWidth: 0 }} />

        {/* Actions droite */}
        <div className="flex items-center gap-0 flex-shrink-0 pr-2">

          {/* @ mention (groupes) */}
          {currentConv?.type === 'GROUP' && (
            <button title="Mentionner"
              onClick={() => {
                const nick = currentConv.participants.find((p) => p.user.id !== currentUserId)?.user?.nickname;
                if (nick) insertMention(nick);
              }}
              className="w-8 h-8 flex items-center justify-center rounded transition text-sm font-bold"
              style={{ color: 'var(--sat-muted)' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--sat-text)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--sat-muted)')}>
              @
            </button>
          )}

          {/* Whisper */}
          {currentConv?.type === 'GROUP' && (
            <button title="Message chuchoté"
              onClick={() => { setWhisperMode((v) => !v); setWhisperTargets([]); }}
              className="w-8 h-8 flex items-center justify-center rounded transition text-base"
              style={{ color: whisperMode ? 'var(--sat-accent)' : 'var(--sat-muted)' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = whisperMode ? 'var(--sat-accent2)' : 'var(--sat-text)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = whisperMode ? 'var(--sat-accent)' : 'var(--sat-muted)')}>
              <EyeOffIcon size={16} />
            </button>
          )}

          {/* Micro — s'affiche si rien à envoyer */}
          {!newMessage.trim() && (
            <button onClick={startRecording} title="Enregistrer un message vocal" aria-label="Enregistrer un message vocal"
              className="w-8 h-8 flex items-center justify-center rounded-full transition ml-0.5 text-white hover:brightness-110 active:scale-95"
              style={{ background: 'linear-gradient(135deg, var(--sat-accent), var(--sat-accent2))' }}>
              <MicIcon size={16} />
            </button>
          )}

          {/* Programmer l'envoi (pas pour un chuchotement) */}
          {newMessage.trim() && !whisperMode && (
            <button onClick={() => setScheduleText(newMessage.trim())} title="Programmer l'envoi" aria-label="Programmer l'envoi"
              className="w-8 h-8 flex items-center justify-center rounded transition"
              style={{ color: 'var(--sat-muted)' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--sat-text)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--sat-muted)')}>
              <ClockIcon size={16} />
            </button>
          )}

          {/* Envoyer */}
          {newMessage.trim() && (
            <button onClick={() => void handleSend()} title="Envoyer"
              className="w-8 h-8 rounded flex items-center justify-center transition ml-0.5"
              style={{ background: 'var(--sat-accent)', color: '#fff' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--sat-accent2)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--sat-accent)')}>
              <SendIcon size={15} style={{ color: '#fff' }} />
            </button>
          )}
        </div>
      </div>
      )}

      {pollOpen && <PollComposer onSend={sendPoll} onClose={() => setPollOpen(false)} />}

      {scheduleText !== null && (
        <ScheduleDialog
          conversationId={currentConversationId}
          content={scheduleText}
          replyToId={replyTo?.id}
          onScheduled={(m) => { scheduled.add(m); setNewMessage(''); setReplyTo(null); }}
          onClose={() => setScheduleText(null)}
        />
      )}

      {/* ── Prévisualisation d'image avant envoi ── */}
      {pendingImage && (
        <ImageSendModal
          file={pendingImage}
          onSend={sendUploadedImage}
          onClose={() => setPendingImage(null)}
        />
      )}
    </div>
  );
}
