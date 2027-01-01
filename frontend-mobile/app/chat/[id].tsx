import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Image } from 'expo-image';
import { Icon } from '@/components/icon';

import { Avatar } from '@/components/avatar';
import { AttachSheet, type AttachChoice, type RecentPhoto } from '@/components/chat/attach-sheet';
import { MessageActions, type MessageAction } from '@/components/chat/message-actions';
import { ReportSheet } from '@/components/report-sheet';
import { MessageBubble } from '@/components/chat/message-bubble';
import { ChatSearch } from '@/components/chat/chat-search';
import { PollComposer } from '@/components/chat/poll-composer';
import { ScheduleSheet, ScheduledBar, formatSendAt, useScheduled } from '@/components/chat/scheduled';
import { formatDuration } from '@/components/chat/voice-message';
import { EmojiSheet } from '@/components/emoji/emoji-picker';
import { Button, EmptyState } from '@/components/ui';
import { LockCodeSheet } from '@/components/chat/contact-sheets';
import { useChatExtrasStore } from '@/store/chat-extras';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { api, uploadFile } from '@/lib/api';
import { ConvThemeProvider, Wallpaper, makeConvTheme } from '@/lib/conv-theme';
import { authClient } from '@/lib/auth-client';
import {
  conversationTitle,
  displayName,
  formatDayLabel,
  formatLastSeen,
  isSameDay,
  messagePreview,
  otherParticipant,
} from '@/lib/format';
import { emitWithAck, getSocket } from '@/lib/socket';
import { callsAvailable, callsUnavailableReason } from '@/lib/webrtc';
import type { ChatMessage, ChatUser, Conversation, MessagesPage } from '@/lib/types';
import { openedChannels } from '@/hooks/use-realtime';
import { useVoiceRecorder } from '@/hooks/use-voice-recorder';
import { useCallStore, type CallType } from '@/store/call';
import { useChatStore } from '@/store/chat';
import { useAlias, useConvPrefs } from '@/store/conv-prefs';
import { useHiddenMessagesStore } from '@/store/hidden-messages';
import { useDraftStore } from '@/store/drafts';
import { useSessionStore } from '@/store/session';
import { usePresenceStore } from '@/store/presence';

type Row =
  | { kind: 'message'; message: ChatMessage; first: boolean }
  | { kind: 'day'; id: string; label: string }
  | { kind: 'unread'; id: string; count: number };

/** Message reçu que `myId` n'a pas encore lu (ni système, ni supprimé). */
function isUnreadFor(m: ChatMessage, myId: string) {
  if (m.sender?.id === myId || m.deletedAt || m.type === 'SYSTEM') return false;
  return !m.readBy?.some((r) => r.userId === myId);
}

/** Premier message non lu et nombre de non-lus, pour la barre « Messages non lus ». */
function findUnread(messages: ChatMessage[], myId: string | undefined) {
  if (!myId) return null;
  const unread = messages.filter((m) => isUnreadFor(m, myId));
  return unread.length ? { id: unread[0].id, count: unread.length } : null;
}

const EMPTY: ChatMessage[] = [];
/** Couleur des chuchotements (violet, comme le badge du site). */
const WHISPER = '#7C3AED';

// Types acceptés par le serveur (backend/src/upload/file-types.ts)
const ACCEPTED_TYPES = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'video/mp4', 'video/webm',
  'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4',
  'application/pdf', 'text/plain',
];
// Noms alternatifs que donnent certains téléphones pour les mêmes formats
const TYPE_ALIASES: Record<string, string> = {
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/mp3': 'audio/mpeg',
  'image/jpg': 'image/jpeg',
};
const DOCUMENT_TYPES = ['application/pdf', 'text/plain', 'audio/*'];
// Même plafond que le serveur (backend/src/upload/upload.controller.ts)
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/**
 * Discussion verrouillée : on demande le code secret avant d'afficher quoi que
 * ce soit (même le nom du contact reste masqué dans l'en-tête).
 */
export default function ChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const locked = useChatStore((s) => !!s.conversations.find((c) => c.id === id)?.mySettings?.lockedAt);
  const unlocked = useChatExtrasStore((s) => s.unlocked);
  const [asking, setAsking] = useState(true);
  if (!locked || unlocked) return <ChatScreen />;
  return (
    <>
      <Stack.Screen options={{ title: 'Discussion verrouillée' }} />
      <EmptyState
        icon="lock-closed-outline"
        title="Discussion verrouillée"
        text="Entre ton code secret pour lire et écrire dans cette discussion."
        action={<Button title="Déverrouiller" small onPress={() => setAsking(true)} style={{ marginTop: 8 }} />}
      />
      <LockCodeSheet visible={asking} mode="verify" onClose={() => setAsking(false)} onDone={() => setAsking(false)} />
    </>
  );
}

function ChatScreen() {
  const params = useLocalSearchParams<{
    id: string;
    title?: string;
    channel?: string;
    announcement?: string;
    topic?: string;
    role?: string;
    communityId?: string;
    mutedUntil?: string;
  }>();
  const id = params.id;
  const isChannel = params.channel === '1';
  // Salon de communauté : qui peut écrire (annonces réservées à l'équipe, sourdine)
  const channelStaff = isChannel && !!params.role && params.role !== 'MEMBER';
  const channelMuted = isChannel && !!params.mutedUntil && new Date(params.mutedUntil) > new Date();
  const readOnly: null | 'announcement' | 'muted' = channelMuted
    ? 'muted'
    : isChannel && params.announcement === '1' && params.role === 'MEMBER'
      ? 'announcement'
      : null;
  const [reportMsg, setReportMsg] = useState<ChatMessage | null>(null);
  const { data: session } = authClient.useSession();
  const myId = session?.user?.id;
  const insets = useSafeAreaInsets();
  const [headerH, setHeaderH] = useState(insets.top + 60);

  const storeConv = useChatStore((s) => s.conversations.find((c) => c.id === id));
  const [fetchedConv, setFetchedConv] = useState<Conversation | null>(null);
  const conv = storeConv ?? fetchedConv;
  const allMessages = useChatStore((s) => s.messages[id] ?? EMPTY);
  // « Supprimer pour moi » : messages masqués sur ce téléphone
  const hiddenIds = useHiddenMessagesStore((s) => s.ids);
  const messages = useMemo(
    () => (hiddenIds.size ? allMessages.filter((m) => !hiddenIds.has(m.id)) : allMessages),
    [allMessages, hiddenIds],
  );
  const pagination = useChatStore((s) => s.pagination[id]);
  const typingIds = useChatStore((s) => s.typing[id]);

  const [loading, setLoading] = useState(!useChatStore.getState().messages[id]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  // Brouillon : on retrouve le message commencé dans cette discussion
  const [text, setText] = useState(() => useDraftStore.getState().drafts[id] ?? '');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [selected, setSelected] = useState<ChatMessage | null>(null);
  // Heure de l'appui long : sert à la fenêtre de 24 h de « Supprimer pour tout le monde »
  const [selectedAt, setSelectedAt] = useState(0);
  // Chuchotement (groupes) : seuls les membres choisis voient le message
  const [whisperMode, setWhisperMode] = useState(false);
  const [whisperTargets, setWhisperTargets] = useState<string[]>([]);
  const [viewer, setViewer] = useState<string | null>(null);
  const inputRef = useRef<TextInputInstance>(null);
  const listRef = useRef<FlatList<Row>>(null);
  const myIdRef = useRef(myId);
  useEffect(() => { myIdRef.current = myId; }, [myId]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  // Barre « Messages non lus » : repérée avant que la discussion soit marquée lue
  const [unreadMarker, setUnreadMarker] = useState(() =>
    findUnread(useChatStore.getState().messages[id] ?? [], myId),
  );
  const unreadScrolled = useRef(false);
  // Bouton pour redescendre, avec le nombre de messages arrivés entre-temps
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  const [newWhileAway, setNewWhileAway] = useState(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTyping = useRef(false);

  const other = conv?.type === 'DM' ? otherParticipant(conv, myId) : undefined;
  const online = usePresenceStore((s) => (other ? !!s.online[other.id] : false));
  const lastSeen = usePresenceStore((s) => (other ? s.lastSeen[other.id] : undefined));
  const alias = useAlias(other?.id);
  const title = isChannel
    ? `# ${params.title ?? 'salon'}`
    : alias || (conv ? conversationTitle(conv, myId) : (params.title ?? ''));

  // Réglages locaux de la conversation (fiche contact) : couleur et fond
  const prefs = useConvPrefs(isChannel ? undefined : id);
  const profileWallpaper = useSessionStore((s) => s.profile?.chatWallpaper ?? null);
  const wallpaper = isChannel ? null : (prefs.wallpaper ?? profileWallpaper);
  const theme = useMemo(() => makeConvTheme(prefs.bubble), [prefs.bubble]);
  const canOpenInfo = !!other || conv?.type === 'GROUP';
  const openContact = () => {
    if (other) router.push({ pathname: '/contact/[id]', params: { id } });
    else if (conv?.type === 'GROUP') router.push({ pathname: '/group/[id]', params: { id } });
  };
  const showSender = conv?.type !== 'DM';

  // Utilisateurs connus (pour afficher « X écrit… »)
  const users = useMemo(() => {
    const map = new Map<string, ChatUser>();
    for (const p of conv?.participants ?? []) map.set(p.user.id, p.user);
    for (const m of messages) if (m.sender) map.set(m.sender.id, m.sender);
    return map;
  }, [conv, messages]);

  const typingLabel = useMemo(() => {
    const names = (typingIds ?? []).filter((u) => u !== myId).map((u) => displayName(users.get(u)));
    if (!names.length) return '';
    if (conv?.type === 'DM') return 'écrit…';
    return names.length === 1 ? `${names[0]} écrit…` : `${names.length} personnes écrivent…`;
  }, [typingIds, users, myId, conv?.type]);

  const subtitle = typingLabel
    ? typingLabel
    : other
      ? online
        ? 'en ligne'
        : formatLastSeen(lastSeen ?? other.lastSeenAt)
      : conv?.type === 'GROUP'
        ? `${conv.participants.length} membres`
        : isChannel
          ? params.topic || (params.announcement === '1' ? 'Salon d’annonces' : 'Salon de communauté')
          : '';

  // Appels : à deux (contact) ou de groupe, comme sur le site
  const isGroup = conv?.type === 'GROUP';
  const canCall = !!other || isGroup;
  const ongoing = useCallStore((s) => (conv ? s.ongoing[conv.id] : undefined));
  const inThisGroupCall = useCallStore((s) => !!conv && s.groupCall?.conversationId === conv.id);
  const canJoin = isGroup && !!ongoing && !inThisGroupCall && !ongoing.participantIds.includes(myId ?? '');
  const startCall = (callType: CallType) => {
    if (!conv || !canCall) return;
    if (!callsAvailable()) {
      Alert.alert('Appels indisponibles', callsUnavailableReason());
      return;
    }
    const started = isGroup
      ? useCallStore.getState().startGroupCall({
          conversationId: conv.id,
          callType,
          groupName: title,
          groupImage: conv.image ?? null,
        })
      : useCallStore.getState().startCall({
          conversationId: conv.id,
          callType,
          peerName: title,
          peerImage: other?.image ?? null,
        });
    if (!started) Alert.alert('Appel en cours', 'Termine ton appel actuel avant d’en lancer un autre.');
  };

  // Appel de groupe déjà en cours ? (bouton « Rejoindre »)
  const convId = conv?.id;
  useEffect(() => {
    if (!isGroup || !convId) return;
    getSocket()?.emit(
      'group_call_status',
      { conversationId: convId },
      (st: { active: boolean; callType: CallType | null; participantIds: string[] } | null) => {
        if (!st) return;
        useCallStore
          .getState()
          .setOngoing(convId, st.active ? { callType: st.callType || 'audio', participantIds: st.participantIds } : null);
      },
    );
  }, [isGroup, convId]);

  const markRead = useCallback(() => {
    getSocket()?.emit('mark_read', { conversationId: id });
  }, [id]);

  // Ouverture : conversation courante, room Socket.IO, premiers messages
  useEffect(() => {
    useChatStore.getState().setCurrent(id);
    if (isChannel) openedChannels.add(id);
    getSocket()?.emit('join_conversation', { conversationId: id });
    let cancelled = false;

    api<MessagesPage>(`/conversations/${id}/messages?limit=40`)
      .then((page) => {
        if (cancelled) return;
        useChatStore.getState().setMessages(id, page.messages, { nextCursor: page.nextCursor, hasMore: page.hasMore });
        setUnreadMarker((cur) => cur ?? findUnread(page.messages, myIdRef.current));
        markRead();
      })
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));

    if (!isChannel && !useChatStore.getState().conversations.some((c) => c.id === id)) {
      api<Conversation>(`/conversations/${id}`)
        .then((c) => !cancelled && setFetchedConv(c))
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      if (useChatStore.getState().current === id) useChatStore.getState().setCurrent(null);
      if (isChannel) openedChannels.delete(id);
      if (isTyping.current) getSocket()?.emit('typing_stop', { conversationId: id });
    };
  }, [id, isChannel, markRead]);

  // Nouveau message reçu pendant qu'on lit la conversation → lu
  const lastId = messages[messages.length - 1]?.id;
  const lastFromOther = messages[messages.length - 1]?.sender?.id !== myId;
  useEffect(() => {
    if (lastId && lastFromOther && !loading) markRead();
  }, [lastId, lastFromOther, loading, markRead]);

  // Le brouillon suit la saisie (pas pendant la modification d'un message)
  useEffect(() => {
    if (!editing) useDraftStore.getState().setDraft(id, text);
  }, [id, text, editing]);

  // Nouveaux messages pendant qu'on lit plus haut : compteur sur le bouton
  const lastIdRef = useRef(lastId);
  useEffect(() => {
    if (lastIdRef.current && lastId && lastId !== lastIdRef.current && awayFromBottom && lastFromOther) {
      setNewWhileAway((n) => n + 1);
    }
    lastIdRef.current = lastId;
  }, [lastId, awayFromBottom, lastFromOther]);

  const loadOlder = async () => {
    if (loadingMore || !pagination?.hasMore || !pagination.nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await api<MessagesPage>(
        `/conversations/${id}/messages?limit=40&cursor=${encodeURIComponent(pagination.nextCursor)}`,
      );
      useChatStore.getState().prependMessages(id, page.messages, { nextCursor: page.nextCursor, hasMore: page.hasMore });
    } catch {
      /* on réessaiera au prochain défilement */
    } finally {
      setLoadingMore(false);
    }
  };

  // Liste inversée : du plus récent au plus ancien, avec séparateurs de jour
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      const prev = messages[i - 1];
      const newDay = !prev || !isSameDay(prev.createdAt, m.createdAt);
      const first =
        newDay ||
        prev.sender?.id !== m.sender?.id ||
        prev.type === 'SYSTEM' ||
        new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() > 5 * 60 * 1000;
      out.push({ kind: 'message', message: m, first });
      // Liste inversée : la barre passe juste au-dessus du premier non-lu
      if (unreadMarker?.id === m.id) out.push({ kind: 'unread', id: `unread-${m.id}`, count: unreadMarker.count });
      if (newDay) out.push({ kind: 'day', id: `day-${m.id}`, label: formatDayLabel(m.createdAt) });
    }
    return out;
  }, [messages, unreadMarker]);

  // À l'ouverture, on s'arrête sur le premier message non lu (pas tout en bas)
  useEffect(() => {
    if (unreadScrolled.current || loading || !unreadMarker) return;
    const index = rows.findIndex((r) => r.kind === 'unread');
    if (index < 0) return;
    unreadScrolled.current = true;
    if (index < 8) return; // déjà visible
    setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.8, animated: false }), 60);
  }, [rows, loading, unreadMarker]);

  // Recherche : aller jusqu'au message, en chargeant l'historique au besoin
  const jumpToMessage = async (target: ChatMessage) => {
    setSearchOpen(false);
    const has = () => (useChatStore.getState().messages[id] ?? []).some((m) => m.id === target.id);
    for (let i = 0; i < 25 && !has(); i++) {
      const p = useChatStore.getState().pagination[id];
      if (!p?.hasMore || !p.nextCursor) break;
      try {
        const page = await api<MessagesPage>(
          `/conversations/${id}/messages?limit=40&cursor=${encodeURIComponent(p.nextCursor)}`,
        );
        useChatStore.getState().prependMessages(id, page.messages, { nextCursor: page.nextCursor, hasMore: page.hasMore });
      } catch {
        break;
      }
    }
    if (!has()) {
      Alert.alert('Message introuvable', 'Ce message est trop ancien pour être affiché.');
      return;
    }
    setHighlightId(target.id);
    setTimeout(() => setHighlightId((h) => (h === target.id ? null : h)), 1800);
  };

  // Défile jusqu'au message surligné une fois la liste à jour
  useEffect(() => {
    if (!highlightId) return;
    const index = rows.findIndex((r) => r.kind === 'message' && r.message.id === highlightId);
    if (index >= 0) listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une fois par message recherché
  }, [highlightId]);

  const onChangeText = (value: string) => {
    setText(value);
    const socket = getSocket();
    if (!socket || editing) return;
    if (!isTyping.current && value) {
      isTyping.current = true;
      socket.emit('typing_start', { conversationId: id });
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      if (isTyping.current) {
        isTyping.current = false;
        socket.emit('typing_stop', { conversationId: id });
      }
    }, 2500);
  };

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      if (editing) {
        await emitWithAck('edit_message', { messageId: editing.id, content });
        setEditing(null);
      } else {
        if (whisperMode && !whisperTargets.length) {
          Alert.alert('Chuchotement', 'Choisis au moins un membre à qui chuchoter.');
          return;
        }
        const msg = await emitWithAck<ChatMessage>('send_message', {
          conversationId: id,
          content,
          replyToId: replyTo?.id,
          ...(whisperMode ? { whisperTo: whisperTargets } : {}),
        });
        // Le message revient aussi par la room ; addMessage déduplique
        if (msg?.id) useChatStore.getState().addMessage(msg);
        setReplyTo(null);
      }
      setText('');
      if (isTyping.current) {
        isTyping.current = false;
        getSocket()?.emit('typing_stop', { conversationId: id });
      }
    } catch (e) {
      Alert.alert("Message non envoyé", (e as Error).message);
    } finally {
      setSending(false);
    }
  };

  // ── Pièces jointes ──
  const [attachOpen, setAttachOpen] = useState(false);
  const scheduled = useScheduled(id, !isChannel);

  const sendPoll = async (poll: { question: string; options: string[]; multiple: boolean }) => {
    try {
      const res = await emitWithAck<{ message?: ChatMessage }>('send_poll', { conversationId: id, ...poll });
      if (res?.message?.id) useChatStore.getState().addMessage(res.message);
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  };

  const scheduleCurrent = async (date: Date) => {
    const m = await scheduled.schedule(text.trim(), date, replyTo?.id);
    setText('');
    setReplyTo(null);
    Alert.alert('Message programmé', `Il sera envoyé ${formatSendAt(m.sendAt)}.`);
  };
  const [emojiOpen, setEmojiOpen] = useState(false);

  /** Envoie un fichier local déjà choisi (galerie, appareil photo ou document). */
  const sendAttachment = async (file: { uri: string; name: string; type: string; size?: number | null }) => {
    const raw = file.type.split(';')[0].toLowerCase();
    const type = TYPE_ALIASES[raw] ?? raw;
    if (!ACCEPTED_TYPES.includes(type)) {
      Alert.alert(
        'Format non pris en charge',
        'Saturn accepte les photos (JPEG, PNG, GIF, WebP), les vidéos MP4 ou WebM, les PDF, les fichiers texte et l\'audio.',
      );
      return;
    }
    if (file.size && file.size > MAX_UPLOAD_BYTES) {
      Alert.alert('Fichier trop lourd', 'La taille maximale est de 50 Mo.');
      return;
    }
    setSending(true);
    try {
      const uploaded = await uploadFile({ uri: file.uri, name: file.name, type });
      const msg = await emitWithAck<ChatMessage>('send_message', {
        conversationId: id,
        content: text.trim() || undefined,
        fileUrl: uploaded.url,
        fileName: uploaded.name,
        fileType: uploaded.type,
        replyToId: replyTo?.id,
        ...(whisperMode && whisperTargets.length ? { whisperTo: whisperTargets } : {}),
      });
      if (msg?.id) useChatStore.getState().addMessage(msg);
      setText('');
      setReplyTo(null);
    } catch (e) {
      Alert.alert('Envoi impossible', (e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const sendPickerAsset = (asset: ImagePicker.ImagePickerAsset) => {
    const fallback = asset.type === 'video' ? 'video/mp4' : 'image/jpeg';
    const type = asset.mimeType || fallback;
    return sendAttachment({
      uri: asset.uri,
      name: asset.fileName || `${asset.type === 'video' ? 'video' : 'photo'}.${type.split('/')[1] || 'jpg'}`,
      type,
      size: asset.fileSize,
    });
  };

  const onAttach = async (choice: AttachChoice) => {
    setAttachOpen(false);
    if (choice === 'poll') {
      setPollOpen(true);
      return;
    }
    if (choice === 'whisper') {
      setEditing(null);
      setWhisperMode(true);
      setWhisperTargets([]);
      return;
    }
    try {
      if (choice === 'gallery') {
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images', 'videos'],
          quality: 0.8,
          allowsEditing: false,
        });
        if (!res.canceled && res.assets[0]) await sendPickerAsset(res.assets[0]);
      } else if (choice === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Caméra', 'Autorise l\'accès à la caméra dans les réglages pour prendre une photo.');
          return;
        }
        const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
        if (!res.canceled && res.assets[0]) await sendPickerAsset(res.assets[0]);
      } else {
        const res = await DocumentPicker.getDocumentAsync({
          type: DOCUMENT_TYPES,
          copyToCacheDirectory: true,
          multiple: false,
        });
        const doc = !res.canceled ? res.assets[0] : undefined;
        if (doc) {
          await sendAttachment({
            uri: doc.uri,
            name: doc.name,
            type: doc.mimeType || 'application/octet-stream',
            size: doc.size,
          });
        }
      }
    } catch (e) {
      Alert.alert('Envoi impossible', (e as Error).message);
    }
  };

  /**
   * Photo récente touchée dans le panneau : on la réencode en JPEG (les
   * iPhone stockent en HEIC, que le serveur refuse) et on la réduit à
   * 2048 px de large au plus.
   */
  // ── Message vocal ──
  const voice = useVoiceRecorder(({ uri }) => {
    sendAttachment({ uri, name: `vocal-${Date.now()}.m4a`, type: 'audio/mp4' });
  });

  const onPickRecent = async (photo: RecentPhoto) => {
    setAttachOpen(false);
    try {
      const info = await MediaLibrary.getAssetInfoAsync(photo);
      const source = info.localUri || info.uri;
      const ctx = ImageManipulator.manipulate(source);
      if (photo.width > 2048) ctx.resize({ width: 2048 });
      const image = await ctx.renderAsync();
      const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
      const base = (photo.filename || 'photo').replace(/\.[^.]+$/, '');
      await sendAttachment({ uri: out.uri, name: `${base}.jpg`, type: 'image/jpeg' });
    } catch (e) {
      Alert.alert('Envoi impossible', (e as Error).message);
    }
  };

  // Messages importants (étoile) de cette discussion, propres à l'utilisateur
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    let cancelled = false;
    api<{ message: { id: string } }[]>(`/starred?conversationId=${encodeURIComponent(id)}`)
      .then((list) => !cancelled && setStarredIds(new Set(list.map((s) => s.message.id))))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id]);

  const setStar = async (messageId: string, star: boolean) => {
    const apply = (on: boolean) =>
      setStarredIds((prev) => {
        const next = new Set(prev);
        if (on) next.add(messageId);
        else next.delete(messageId);
        return next;
      });
    apply(star); // affichage immédiat, annulé si le serveur refuse
    try {
      await api(`/starred/${messageId}`, { method: star ? 'POST' : 'DELETE' });
    } catch (e) {
      apply(!star);
      Alert.alert('Action impossible', (e as Error).message);
    }
  };

  const toggleReaction = useCallback((m: ChatMessage, emoji: string) => {
    emitWithAck('add_reaction', { messageId: m.id, emoji }).catch(() => {});
  }, []);

  const onAction = async (action: MessageAction) => {
    const m = selected;
    setSelected(null);
    if (!m) return;
    if (action === 'reply') {
      setEditing(null);
      setReplyTo(m);
      inputRef.current?.focus();
    } else if (action === 'forward') {
      router.push({ pathname: '/forward', params: { messageId: m.id, preview: messagePreview(m, undefined) } });
    } else if (action === 'copy') {
      await Clipboard.setStringAsync(m.content);
    } else if (action === 'star') {
      void setStar(m.id, !starredIds.has(m.id));
    } else if (action === 'edit') {
      setReplyTo(null);
      setEditing(m);
      setText(m.content);
      inputRef.current?.focus();
    } else if (action === 'deleteForMe') {
      void useHiddenMessagesStore.getState().hide(m.id);
    } else if (action === 'report') {
      setReportMsg(m);
    } else if (action === 'deleteForAll') {
      emitWithAck('delete_message', { messageId: m.id }).catch((e: Error) =>
        Alert.alert('Suppression impossible', e.message),
      );
    }
  };

  // Pour tous : son message de moins de 24 h, ou modération par un admin du groupe (règle du serveur)
  const myRole = conv?.participants.find((p) => p.user.id === myId)?.role;
  const canDeleteForAll = (m: ChatMessage | null) =>
    !!m &&
    ((m.sender?.id === myId && selectedAt - new Date(m.createdAt).getTime() < 24 * 60 * 60 * 1000) ||
      (conv?.type === 'GROUP' && myRole === 'ADMIN') ||
      channelStaff);

  const whisperCandidates = useMemo(
    () => (conv?.type === 'GROUP' ? conv.participants.map((p) => p.user).filter((u) => u.id !== myId) : []),
    [conv, myId],
  );

  const onLongPress = useCallback((m: ChatMessage) => {
    setSelectedAt(Date.now());
    setSelected(m);
  }, []);

  return (
    <ConvThemeProvider bubble={prefs.bubble}>
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <Wallpaper value={wallpaper} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.accent} />
          </View>
        ) : error && !messages.length ? (
          <EmptyState icon="alert-circle-outline" title="Impossible de charger les messages" text={error} />
        ) : (
          <FlatList
            ref={listRef}
            data={rows}
            inverted
            keyExtractor={(r) => (r.kind === 'message' ? r.message.id : r.id)}
            onScroll={(e) => {
              const away = e.nativeEvent.contentOffset.y > 500;
              if (away !== awayFromBottom) setAwayFromBottom(away);
              if (!away && newWhileAway) setNewWhileAway(0);
            }}
            scrollEventThrottle={100}
            onScrollToIndexFailed={(info) => {
              // Ligne pas encore mesurée : on s'en approche puis on réessaie
              listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
              setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, viewPosition: 0.5, animated: true }), 120);
            }}
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <View style={styles.day}>
                  <Text style={styles.dayText}>{item.label}</Text>
                </View>
              ) : item.kind === 'unread' ? (
                <View style={styles.unreadRow} accessibilityRole="text">
                  <View style={styles.unreadLine} />
                  <Text style={styles.unreadText}>
                    {item.count > 1 ? `${item.count} messages non lus` : '1 message non lu'}
                  </Text>
                  <View style={styles.unreadLine} />
                </View>
              ) : (
                <View style={highlightId === item.message.id && { backgroundColor: theme.soft }}>
                <MessageBubble
                  message={item.message}
                  myId={myId}
                  showSender={showSender}
                  firstOfGroup={item.first}
                  onLongPress={onLongPress}
                  onToggleReaction={toggleReaction}
                  onOpenImage={setViewer}
                  starred={starredIds.has(item.message.id)}
                  tint={theme.accent}
                />
                </View>
              )
            }
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 12 }} color={theme.accent} /> : undefined}
            ListEmptyComponent={
              <View style={[styles.center, { transform: [{ scaleY: -1 }] }]}>
                <Text style={styles.emptyText}>Aucun message pour l&apos;instant. Dis bonjour !</Text>
              </View>
            }
            // Liste inversée : le bas du contenu est en haut de l'écran, sous les boutons flottants
            contentContainerStyle={{ paddingTop: 8, paddingBottom: headerH + 8, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          />
        )}

        {whisperMode && !editing && (
          <View style={styles.whisperBar}>
            <View style={styles.whisperHead}>
              <Icon name="eye-off-outline" size={17} color={WHISPER} />
              <Text style={styles.whisperTitle}>
                {whisperTargets.length
                  ? `Chuchoter à ${whisperTargets.length} membre${whisperTargets.length > 1 ? 's' : ''}`
                  : 'Chuchoter à…'}
              </Text>
              <Pressable
                hitSlop={10}
                onPress={() => {
                  setWhisperMode(false);
                  setWhisperTargets([]);
                }}
                accessibilityLabel="Arrêter de chuchoter"
              >
                <Icon name="close" size={20} color={Colors.muted} />
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
              {whisperCandidates.map((u) => {
                const on = whisperTargets.includes(u.id);
                return (
                  <Pressable
                    key={u.id}
                    onPress={() => setWhisperTargets((t) => (on ? t.filter((x) => x !== u.id) : [...t, u.id]))}
                    style={[styles.whisperChip, on && styles.whisperChipOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Avatar user={u} size={22} />
                    <Text style={[styles.whisperChipText, on && { color: Colors.text }]} numberOfLines={1}>
                      {displayName(u)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {(replyTo || editing) && (
          <View style={styles.contextBar}>
            <Icon
              name={editing ? 'create-outline' : 'arrow-undo-outline'}
              size={18}
              color={theme.accent}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.contextTitle, { color: theme.accent }]}>
                {editing ? 'Modifier le message' : `Réponse à ${displayName(replyTo?.sender)}`}
              </Text>
              <Text style={styles.contextText} numberOfLines={1}>
                {(editing ?? replyTo)?.content || 'Photo'}
              </Text>
            </View>
            <Pressable
              hitSlop={10}
              onPress={() => {
                if (editing) setText('');
                setEditing(null);
                setReplyTo(null);
              }}
            >
              <Icon name="close" size={20} color={Colors.muted} />
            </Pressable>
          </View>
        )}

        {/* Zone de saisie (façon WhatsApp) : « + », champ avec appareil photo, puis micro ou envoyer */}
        {readOnly ? (
          <View style={[styles.readOnly, { paddingBottom: Math.max(insets.bottom, 10) + 6 }]}>
            <Icon name={readOnly === 'muted' ? 'notifications-off-outline' : 'lock-closed-outline'} size={18} color={Colors.muted} />
            <Text style={styles.readOnlyText}>
              {readOnly === 'muted'
                ? `L’équipe t’a rendu muet jusqu’à ${new Date(params.mutedUntil!).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}.`
                : 'Seule l’équipe de la communauté peut écrire ici.'}
            </Text>
          </View>
        ) : voice.recording ? (
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            <Pressable
              onPress={() => voice.finish(false)}
              style={({ pressed }) => [styles.roundButton, pressed && styles.roundPressed]}
              accessibilityLabel="Annuler le message vocal"
            >
              <Icon name="trash-outline" size={22} color={Colors.error} />
            </Pressable>
            <View style={[styles.input, styles.recordingPill]}>
              <RecordingDot />
              <Text style={styles.recordingTime}>{formatDuration(voice.seconds)}</Text>
              <Text style={styles.recordingHint} numberOfLines={1}>
                Enregistrement…
              </Text>
            </View>
            <Pressable
              onPress={() => voice.finish(true)}
              style={[styles.send, { backgroundColor: theme.accent }]}
              accessibilityLabel="Envoyer le message vocal"
            >
              <Icon name="send" size={20} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <>
          <ScheduledBar items={scheduled.items} onCancel={(sid) => void scheduled.cancel(sid).catch(() => {})} />
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            {!editing && (
              <Pressable
                onPress={() => setAttachOpen(true)}
                style={({ pressed }) => [styles.roundButton, pressed && styles.roundPressed]}
                disabled={sending}
                accessibilityLabel="Joindre un fichier"
              >
                <Icon name="add" size={28} color={Colors.text} />
              </Pressable>
            )}
            <View style={{ flex: 1 }}>
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={onChangeText}
                placeholder={whisperMode && !editing ? 'Message chuchoté…' : 'Message'}
                placeholderTextColor={Colors.faint}
                style={[
                  styles.input,
                  styles.inputWithEmoji,
                  !text && !editing && { paddingRight: 48 },
                  whisperMode && !editing && { borderColor: WHISPER, borderWidth: 1 },
                ]}
                multiline
                maxLength={4000}
              />
              <Pressable
                onPress={() => { inputRef.current?.blur(); setEmojiOpen(true); }}
                style={styles.inputEmoji}
                hitSlop={6}
                accessibilityLabel="Insérer un émoji"
              >
                <Icon name="happy-outline" size={24} color={Colors.muted} />
              </Pressable>
              {!text && !editing && (
                <Pressable
                  onPress={() => onAttach('camera')}
                  disabled={sending}
                  style={styles.inputCamera}
                  hitSlop={6}
                  accessibilityLabel="Prendre une photo"
                >
                  <Icon name="camera-outline" size={24} color={Colors.muted} />
                </Pressable>
              )}
            </View>
            {!text.trim() && !editing && !sending ? (
              <Pressable
                onPress={voice.start}
                style={({ pressed }) => [styles.send, { backgroundColor: theme.accent }, pressed && { opacity: 0.85 }]}
                accessibilityLabel="Enregistrer un message vocal"
              >
                <Icon name="mic" size={22} color="#fff" />
              </Pressable>
            ) : (
              <Pressable
                onPress={send}
                // Appui long : programmer l'envoi (comme Telegram)
                onLongPress={() => {
                  if (text.trim() && !editing && !whisperMode && !isChannel) setScheduleOpen(true);
                }}
                delayLongPress={350}
                disabled={!text.trim() || sending}
                style={[styles.send, { backgroundColor: theme.accent }, (!text.trim() || sending) && { opacity: 0.45 }]}
                accessibilityLabel="Envoyer"
              >
                {sending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Icon name={editing ? 'checkmark' : 'send'} size={20} color="#fff" />
                )}
              </Pressable>
            )}
          </View>
          </>
        )}
      </KeyboardAvoidingView>

      {/* En-tête flottant (façon WhatsApp) : bouton retour et pastille du contact */}
      <View
        style={[styles.floatingHeader, { paddingTop: insets.top + 6 }]}
        pointerEvents="box-none"
        onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}
      >
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={({ pressed }) => [styles.pill, styles.backPill, pressed && styles.pillPressed]}
          accessibilityLabel="Retour"
          hitSlop={6}
        >
          <Icon name="chevron-back" size={24} color={theme.accent} />
        </Pressable>
        <Pressable
          onPress={openContact}
          disabled={!canOpenInfo}
          style={({ pressed }) => [styles.pill, styles.titlePill, pressed && styles.pillPressed]}
          accessibilityRole={canOpenInfo ? 'button' : undefined}
          accessibilityLabel={canOpenInfo ? `${other ? 'Infos du contact' : 'Infos du groupe'} ${title}` : undefined}
        >
          {other ? (
            <Avatar user={other} size={34} online={online} />
          ) : !isChannel && conv ? (
            <Avatar name={title} image={conv.image} size={34} />
          ) : null}
          <View style={{ flexShrink: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={[styles.headerName, { flexShrink: 1 }]} numberOfLines={1}>
                {title}
              </Text>
              {!!conv?.disappearingSeconds && (
                <Icon name="timer-outline" size={15} color={Colors.muted} />
              )}
            </View>
            {!!subtitle && (
              <Text style={[styles.headerSub, (typingLabel || online) && { color: theme.accent }]} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
        </Pressable>
        <View style={{ flex: 1 }} />
        {canJoin && ongoing && (
          // Un appel de groupe est en cours : on propose de le rejoindre
          <Pressable
            onPress={() => startCall(ongoing.callType)}
            style={({ pressed }) => [styles.joinPill, pressed && styles.pillPressed]}
            accessibilityLabel="Rejoindre l’appel en cours"
          >
            <Icon name={ongoing.callType === 'video' ? 'videocam-outline' : 'call'} size={17} color={Colors.white} />
            <Text style={styles.joinText}>Rejoindre</Text>
          </Pressable>
        )}
        {/* En-tête épuré : seulement les appels. Recherche et messages importants sont dans la fiche du contact / du groupe. */}
        {canCall && !canJoin && (
          <View style={[styles.pill, styles.callPill]}>
            <Pressable
              onPress={() => startCall('video')}
              style={({ pressed }) => [styles.callBtn, pressed && styles.pillPressed]}
              accessibilityLabel={isGroup ? 'Appel vidéo de groupe' : 'Appel vidéo'}
              hitSlop={4}
            >
              <Icon name="videocam-outline" size={23} color={Colors.text} />
            </Pressable>
            <Pressable
              onPress={() => startCall('audio')}
              style={({ pressed }) => [styles.callBtn, pressed && styles.pillPressed]}
              accessibilityLabel={isGroup ? 'Appel vocal de groupe' : 'Appel audio'}
              hitSlop={4}
            >
              <Icon name="call-outline" size={21} color={Colors.text} />
            </Pressable>
          </View>
        )}
      </View>

      {awayFromBottom && !searchOpen && (
        <Pressable
          onPress={() => {
            listRef.current?.scrollToOffset({ offset: 0, animated: true });
            setNewWhileAway(0);
          }}
          style={({ pressed }) => [styles.toBottom, { bottom: insets.bottom + 84 }, pressed && styles.pillPressed]}
          accessibilityLabel="Aller au dernier message"
        >
          <Icon name="chevron-down" size={22} color={Colors.text} />
          {newWhileAway > 0 && (
            <View style={[styles.toBottomBadge, { backgroundColor: theme.accent }]}>
              <Text style={styles.toBottomBadgeText}>{newWhileAway > 99 ? '99+' : newWhileAway}</Text>
            </View>
          )}
        </Pressable>
      )}

      {searchOpen && (
        <ChatSearch
          conversationId={id}
          top={insets.top + 6}
          onJump={jumpToMessage}
          onClose={() => setSearchOpen(false)}
        />
      )}

      <PollComposer visible={pollOpen} onClose={() => setPollOpen(false)} onSend={sendPoll} />

      <ScheduleSheet
        visible={scheduleOpen}
        content={text.trim()}
        onClose={() => setScheduleOpen(false)}
        onSchedule={scheduleCurrent}
      />

      <AttachSheet
        visible={attachOpen}
        onClose={() => setAttachOpen(false)}
        onChoose={onAttach}
        onPickRecent={onPickRecent}
        whisper={conv?.type === 'GROUP'}
      />

      <EmojiSheet
        visible={emojiOpen}
        onClose={() => setEmojiOpen(false)}
        onSelect={(e) => onChangeText(text + e)}
      />

      <MessageActions
        message={selected}
        myId={myId}
        mine={selected?.sender?.id === myId}
        canDeleteForAll={canDeleteForAll(selected)}
        starred={!!selected && starredIds.has(selected.id)}
        onClose={() => setSelected(null)}
        onReact={(emoji) => {
          if (selected) toggleReaction(selected, emoji);
          setSelected(null);
        }}
        onAction={onAction}
      />
      <ReportSheet
        target={
          reportMsg
            ? {
                type: 'MESSAGE',
                label: `le message de ${displayName(reportMsg.sender)}`,
                messageId: reportMsg.id,
                communityId: isChannel ? params.communityId : undefined,
              }
            : null
        }
        onClose={() => setReportMsg(null)}
      />

      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={styles.viewer} onPress={() => setViewer(null)}>
          {viewer && <Image source={{ uri: viewer }} style={{ width: '100%', height: '80%' }} contentFit="contain" />}
          <Icon name="close" size={30} color="#fff" style={[styles.viewerClose, { top: insets.top + 12 }]} />
        </Pressable>
      </Modal>
    </View>
    </ConvThemeProvider>
  );
}

/** Point rouge qui clignote pendant l'enregistrement. */
function RecordingDot() {
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.25, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[styles.recordingDot, { opacity }]} />;
}

const styles = themedStyles(() => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { color: Colors.muted, fontSize: 15, fontFamily: Fonts.regular, textAlign: 'center' },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 6,
  },
  pill: {
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    shadowColor: '#2B2A27',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  pillPressed: { backgroundColor: Colors.hover },
  backPill: { width: 48, alignItems: 'center', justifyContent: 'center' },
  callPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  joinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: '#22A06B',
    marginRight: 8,
  },
  joinText: { color: Colors.white, fontSize: 15, fontFamily: Fonts.semibold },
  callBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  titlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 7,
    paddingRight: 16,
    flexShrink: 1,
    maxWidth: 280,
  },
  headerName: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  headerSub: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.muted },
  day: { alignItems: 'center', marginVertical: 10 },
  unreadRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 10, paddingHorizontal: 14 },
  unreadLine: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: Colors.error },
  unreadText: {
    fontSize: 12,
    fontFamily: Fonts.bold,
    color: '#fff',
    backgroundColor: Colors.error,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  toBottom: {
    position: 'absolute',
    right: 14,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    elevation: 4,
    shadowColor: '#2B2A27',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  toBottomBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toBottomBadgeText: { color: '#fff', fontSize: 11, fontFamily: Fonts.bold },
  dayText: {
    fontSize: 12,
    fontFamily: Fonts.semibold,
    color: Colors.muted,
    backgroundColor: Colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  whisperBar: {
    gap: 8,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border2,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  whisperHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  whisperTitle: { flex: 1, fontSize: 13, fontFamily: Fonts.bold, color: WHISPER },
  whisperChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 160,
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border2,
    backgroundColor: Colors.bg,
  },
  whisperChipOn: { borderColor: WHISPER, backgroundColor: 'rgba(124, 58, 237, 0.12)' },
  whisperChipText: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted },
  contextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border2,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  contextTitle: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.primary },
  contextText: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted },
  readOnly: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border2,
  },
  readOnlyText: { flexShrink: 1, fontSize: 15, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 8,
    backgroundColor: Colors.bg,
  },
  roundButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundPressed: { backgroundColor: Colors.hover },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    borderRadius: 23,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16, fontFamily: Fonts.regular,
    color: Colors.text,
  },
  inputWithEmoji: { paddingLeft: 46 },
  inputEmoji: {
    position: 'absolute',
    left: 12,
    bottom: 11,
  },
  inputCamera: {
    position: 'absolute',
    right: 12,
    bottom: 11,
  },
  recordingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 0,
    paddingBottom: 0,
    height: 46,
  },
  recordingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.error },
  recordingTime: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text, fontVariant: ['tabular-nums'] },
  recordingHint: { flex: 1, fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  viewerClose: { position: 'absolute', right: 18 },
}));
