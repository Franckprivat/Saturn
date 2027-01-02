'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSession } from '@/lib/auth-client';
import { useChatStore, type ChatMessage, type ChatUser, type Conversation } from '@/store/chatStore';
import { usePresenceStore } from '@/store/presenceStore';
import { useChatSocket } from '@/hooks/useChatSocket';
import { api } from '@/lib/api';
import { useSearchParams } from 'next/navigation';
import { GroupPanel } from '@/components/chat/GroupPanel';
import { PageLoader } from '@/components/ui/Spinner';
import { MessagesSkeleton } from '@/components/ui/Skeletons';
import { wallpaperStyle } from '@/lib/wallpapers';
import { ContactPanel } from '@/components/chat/ContactPanel';
import { useChatExtrasStore } from '@/store/chatExtrasStore';
import { LockedConversation } from '@/components/chat/LockedConversation';
import { SidePanelFrame } from '@/components/layout/SidePanelFrame';
import { DeleteMessageDialog } from '@/components/chat/DeleteMessageDialog';
import { convAccentStyle, getConvPrefs, setConvPrefs, type ConvPrefs } from '@/lib/convPrefs';
import { effectiveTheme } from '@/lib/chatThemes';
import { useChatThemeStore } from '@/store/chatThemeStore';
import { getHiddenMessageIds, hideMessageForMe } from '@/lib/hiddenMessages';
import { toast } from '@/components/ui/Toast';
import { apiErrorMessage } from '@/lib/errors';
import { ConversationList } from '@/components/chat/ConversationList';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { MessageItem } from '@/components/chat/MessageItem';
import { useStableCallback } from '@/hooks/useStableCallback';
import { useShallow } from 'zustand/react/shallow';
import { ChatComposer } from '@/components/chat/ChatComposer';
import { ChatSearch } from '@/components/chat/ChatSearch';
import { UnreadDivider, ScrollToBottomButton, isUnreadFor } from '@/components/chat/UnreadMarkers';
import { ForwardDialog } from '@/components/chat/ForwardDialog';
import { StarredDialog } from '@/components/chat/StarredDialog';
import { MobileBackButton } from '@/components/layout/MobileBackButton';
import { cx, getLocalAlias, setLocalAlias } from '@/components/chat/utils';
import { useHideMobileNav } from '@/store/mobileNavStore';

type GroupPanelProps = React.ComponentProps<typeof GroupPanel>;
interface GroupDetail {
  name?: string | null;
  description?: string | null;
  image?: string | null;
  creatorId?: string | null;
  participants: GroupPanelProps['participants'];
  messages?: GroupPanelProps['attachments'];
}

// ── Page principale ────────────────────────────────────────────────────────────
// Elle garde l'état partagé (conversation ouverte, messages, panneaux) ; l'affichage
// est découpé dans components/chat/.

function ChatPageContent() {
  const searchParams = useSearchParams();
  const [currentUser, setCurrentUser] = useState<{ id: string } | null>(null);
  const {
    conversations, messagesByConversationId, paginationByConversationId, currentConversationId, unreadCounts,
    setConversations, setCurrentConversationId, setMessages, prependMessages,
  } = useChatStore(useShallow((s) => ({
    conversations: s.conversations,
    messagesByConversationId: s.messagesByConversationId,
    paginationByConversationId: s.paginationByConversationId,
    currentConversationId: s.currentConversationId,
    unreadCounts: s.unreadCounts,
    setConversations: s.setConversations,
    setCurrentConversationId: s.setCurrentConversationId,
    setMessages: s.setMessages,
    prependMessages: s.prependMessages,
  })));
  // Abonnement aux DONNÉES de présence (pas aux getters) → re-render garanti
  const onlineUserIds = usePresenceStore((s) => s.onlineUserIds);
  const lastSeenById = usePresenceStore((s) => s.lastSeenById);
  const isOnline = useCallback((userId: string) => onlineUserIds.has(userId), [onlineUserIds]);
  const socket = useChatSocket();

  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Téléphone : une seule colonne à la fois (liste ou conversation ouverte)
  const [mobileShowChat, setMobileShowChat] = useState(() => !!searchParams.get('conversationId'));
  useHideMobileNav(mobileShowChat);

  // UI state
  const [showGroupPanel, setShowGroupPanel] = useState(false);
  const [groupDetail, setGroupDetail] = useState<GroupDetail | null>(null);

  // Typing
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({}); // userId -> nickname

  // Réponse / édition / réactions (parité avec les salons de communauté)
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [reactionPicker, setReactionPicker] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [friends, setFriends] = useState<ChatUser[]>([]);

  // Surnom local
  const [aliasMap, setAliasMap] = useState<Record<string, string>>({});

  // Panneau contact (DM)
  const [showContactPanel, setShowContactPanel] = useState(false);

  // Thème par défaut des discussions (profil), façon WhatsApp
  const defaultTheme = useChatThemeStore();

  // ── Init ──
  useEffect(() => {
    getSession().then(({ data }) => {
      if (data?.user) setCurrentUser(data.user);
    }).catch(() => {});
    api.get('/friends').then((r) => setFriends(r.data))
      .catch((err) => toast(apiErrorMessage(err, 'Chargement des amis impossible'), 'error'));
    useChatThemeStore.getState().load().catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      setLoadingConvs(true);
      try {
        const res = await api.get('/conversations');
        setConversations(res.data);
      } catch { /* le pont global réessaie à la connexion du socket */ }
      finally { setLoadingConvs(false); }
    })();
  }, []);

  // Sélection réactive : dès que la liste arrive (fetch local OU pont global
  // après reconnexion), on ouvre la conversation de l'URL ou la plus récente.
  useEffect(() => {
    if (currentConversationId || !conversations.length) return;
    const fromUrl = searchParams.get('conversationId');
    setCurrentConversationId(fromUrl || conversations[0].id);
  }, [conversations, currentConversationId, searchParams]);

  // Lien direct vers une conversation (amis, notifications) : on l'ouvre même
  // si une autre était déjà sélectionnée, et en plein écran sur téléphone
  const urlConversationId = searchParams.get('conversationId');
  useEffect(() => {
    if (!urlConversationId) return;
    setCurrentConversationId(urlConversationId);
    setMobileShowChat(true);
  }, [urlConversationId, setCurrentConversationId]);

  useEffect(() => {
    if (!currentConversationId) return;
    if (messagesByConversationId[currentConversationId]) return;
    (async () => {
      setLoadingMsgs(true);
      try {
        const res = await api.get(`/conversations/${currentConversationId}/messages`);
        const data = res.data;
        const msgs = Array.isArray(data) ? data : (data?.messages ?? []);
        setMessages(currentConversationId, msgs, { nextCursor: data?.nextCursor ?? null, hasMore: data?.hasMore ?? false });
      } catch { setError('Erreur de chargement des messages'); }
      finally { setLoadingMsgs(false); }
    })();
  }, [currentConversationId]);

  // Ouvrir une conversation = la marquer comme lue (reçus ✓✓ côté expéditeur)
  useEffect(() => {
    if (!socket || !currentConversationId) return;
    socket.emit('join_conversation', { conversationId: currentConversationId });
  }, [socket, currentConversationId]);

  // Barre « Messages non lus » : repérée une fois les messages chargés, juste
  // avant de tout marquer comme lu (sinon on ne saurait plus où elle tombe).
  const [unreadMarker, setUnreadMarker] = useState<{ convId: string; messageId: string; count: number } | null>(null);
  const markerConvRef = useRef<string | null>(null);
  const messagesLoaded = !!(currentConversationId && messagesByConversationId[currentConversationId]);
  useEffect(() => {
    if (!socket || !currentConversationId || !messagesLoaded || !currentUser) return;
    socket.emit('mark_read', { conversationId: currentConversationId });
    // Une seule fois par ouverture : un second passage verrait tout déjà lu
    if (markerConvRef.current === currentConversationId) return;
    markerConvRef.current = currentConversationId;
    const msgs = useChatStore.getState().messagesByConversationId[currentConversationId] ?? [];
    const unread = msgs.filter((m) => isUnreadFor(m, currentUser.id));
    setUnreadMarker(unread.length ? { convId: currentConversationId, messageId: unread[0].id, count: unread.length } : null);
    if (unread.length) {
      // On ouvre la discussion sur le premier message non lu, pas tout en bas
      setTimeout(() => document.getElementById('sat-unread-divider')?.scrollIntoView({ block: 'center' }), 80);
    }
  }, [socket, currentConversationId, messagesLoaded, currentUser]);

  // Le store est alimenté par le pont global (AppShell) — ici, uniquement l'UX locale
  useEffect(() => {
    if (!socket) return;
    const handler = (msg: ChatMessage) => {
      // Effacer typing quand le message arrive
      setTypingUsers((prev) => { const n = { ...prev }; delete n[msg.sender?.id]; return n; });
      // Message reçu pendant qu'on lit la conversation → lu immédiatement
      if (msg.conversationId === currentConversationId && msg.sender?.id !== currentUser?.id) {
        socket.emit('mark_read', { conversationId: msg.conversationId });
      }
    };
    socket.on('new_message', handler);

    // Typing events
    const typingHandler = ({ userId, conversationId }: { userId: string; conversationId: string }) => {
      if (conversationId !== currentConversationId) return;
      const conv = useChatStore.getState().conversations.find((c) => c.id === conversationId);
      const member = conv?.participants.find((p) => p.user.id === userId)?.user;
      if (member && userId !== currentUser?.id) {
        setTypingUsers((prev) => ({ ...prev, [userId]: member.nickname || member.email || '...' }));
      }
    };
    const stopTypingHandler = ({ userId }: { userId: string }) => {
      setTypingUsers((prev) => { const n = { ...prev }; delete n[userId]; return n; });
    };
    socket.on('user_typing', typingHandler);
    socket.on('user_stopped_typing', stopTypingHandler);

    return () => {
      socket.off('new_message', handler);
      socket.off('user_typing', typingHandler);
      socket.off('user_stopped_typing', stopTypingHandler);
    };
  }, [socket, currentConversationId, currentUser]);

  // Auto-scroll uniquement quand un nouveau message arrive en bas
  // (pas quand on charge l'historique en haut)
  const lastMessageId = currentConversationId
    ? messagesByConversationId[currentConversationId]?.at(-1)?.id
    : undefined;
  // On ne ramène en bas que si l'on y était déjà, ou si le message vient de
  // nous : lire l'historique n'est plus interrompu par chaque nouveau message.
  const scrollRef = useRef<HTMLDivElement>(null);
  const [nearBottom, setNearBottom] = useState(true);
  const [newWhileAway, setNewWhileAway] = useState(0);
  const lastConvRef = useRef<string | null>(null);
  useEffect(() => {
    const convChanged = lastConvRef.current !== currentConversationId;
    lastConvRef.current = currentConversationId;
    const last = currentConversationId ? useChatStore.getState().messagesByConversationId[currentConversationId]?.at(-1) : undefined;
    const mine = last?.sender?.id === currentUser?.id;
    if (convChanged || nearBottom || mine) {
      messagesEndRef.current?.scrollIntoView({ behavior: convChanged ? 'auto' : 'smooth' });
      setNewWhileAway(0);
    } else if (last) {
      setNewWhileAway((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement à l'arrivée d'un message ou au changement de discussion
  }, [lastMessageId, currentConversationId]);

  const handleMessagesScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 240;
    stickToBottomRef.current = near;
    setNearBottom(near);
    if (near) setNewWhileAway(0);
  };

  // Les photos et vidéos se chargent après le premier défilement et
  // allongent la liste : tant qu'on est en bas, on y reste.
  const stickToBottomRef = useRef(true);
  useEffect(() => {
    stickToBottomRef.current = true;
    const el = scrollRef.current;
    if (!el) return;
    const keepBottom = () => {
      if (stickToBottomRef.current) el.scrollTop = el.scrollHeight;
    };
    // On surveille la taille de chaque message, y compris ceux qui arrivent ensuite
    const sizes = new ResizeObserver(keepBottom);
    const watchAll = () => Array.from(el.children).forEach((child) => sizes.observe(child));
    watchAll();
    const added = new MutationObserver(watchAll);
    added.observe(el, { childList: true });
    return () => { sizes.disconnect(); added.disconnect(); };
  }, [currentConversationId, messagesLoaded]);

  useEffect(() => {
    if (!currentUser || !conversations.length) return;
    const map: Record<string, string> = {};
    conversations.forEach((conv) => {
      if (conv.type !== 'DM') return;
      const other = conv.participants.find((p) => p.user.id !== currentUser.id)?.user;
      if (other) map[other.id] = getLocalAlias(currentUser.id, other.id);
    });
    setAliasMap(map);
  }, [currentUser, conversations]);

  // Fermer les panneaux quand on change de conv + charger les préférences locales
  useEffect(() => {
    setShowGroupPanel(false);
    setShowContactPanel(false);
    setTypingUsers({});
    setReplyTo(null);
    setEditingId(null);
    setReactionPicker(null);
    setShowSearch(false);
    if (markerConvRef.current !== currentConversationId) markerConvRef.current = null;
    setNearBottom(true);
    setNewWhileAway(0);
  }, [currentConversationId]);

  // Ancien thème gardé dans ce navigateur : envoyé une fois au serveur pour
  // être retrouvé sur tous les appareils, puis oublié localement.
  useEffect(() => {
    if (!currentUser?.id || !currentConversationId) return;
    const local = getConvPrefs(currentUser.id, currentConversationId);
    if (!local.wallpaper && !local.bubble) return;
    const conv = useChatStore.getState().conversations.find((c) => c.id === currentConversationId);
    if (!conv) return;
    const userId = currentUser.id;
    const convId = currentConversationId;
    const forget = () => setConvPrefs(userId, convId, { wallpaper: undefined, bubble: undefined });
    if (conv.mySettings?.themeWallpaper || conv.mySettings?.themeBubble) { forget(); return; }
    api.patch(`/conversations/${convId}/settings`, { themeWallpaper: local.wallpaper ?? null, themeBubble: local.bubble ?? null })
      .then((r) => { useChatStore.getState().patchConversation(convId, { mySettings: r.data }); forget(); })
      .catch(() => {});
  }, [currentUser, currentConversationId, conversations.length]);

  // ── Helpers ──
  const currentMessages = useMemo(
    () => (currentConversationId ? messagesByConversationId[currentConversationId] ?? [] : []),
    [currentConversationId, messagesByConversationId],
  );
  const currentConv = conversations.find((c) => c.id === currentConversationId);
  const theme = effectiveTheme(currentConv?.mySettings, defaultTheme);
  const convPrefs: ConvPrefs = { wallpaper: theme.wallpaper, bubble: theme.bubble ?? undefined };
  // Discussion verrouillée : rien n'est affiché tant que le code n'a pas été saisi
  const chatUnlocked = useChatExtrasStore((s) => s.unlocked);
  const lockedOut = !!currentConv?.mySettings?.lockedAt && !chatUnlocked;

  const getOtherUser = useCallback(
    (conv: Conversation) => conv.type === 'GROUP' ? null : conv.participants.find((p) => p.user.id !== currentUser?.id)?.user || null,
    [currentUser],
  );

  const getTitle = useCallback(
    (conv: Conversation) => {
      if (conv.type === 'GROUP') return conv.name || 'Groupe';
      const other = getOtherUser(conv);
      return other ? (aliasMap[other.id] || other.nickname || other.email) : 'Conversation';
    },
    [aliasMap, getOtherUser],
  );

  // ── Éditer un message ──
  const submitEdit = useStableCallback(() => {
    if (!socket || !editingId || !editContent.trim()) return;
    socket.emit('edit_message', { messageId: editingId, content: editContent.trim() });
    setEditingId(null);
  });

  // ── Réagir ──
  const toggleReaction = useStableCallback((messageId: string, emoji: string) => {
    socket?.emit('add_reaction', { messageId, emoji });
    setReactionPicker(null);
  });

  // ── Charger l'historique plus ancien ──
  const loadOlderMessages = async () => {
    if (!currentConversationId || loadingMore) return;
    const pagination = paginationByConversationId[currentConversationId];
    if (!pagination?.hasMore || !pagination.nextCursor) return;
    setLoadingMore(true);
    try {
      const res = await api.get(`/conversations/${currentConversationId}/messages`, {
        params: { cursor: pagination.nextCursor },
      });
      prependMessages(currentConversationId, res.data.messages ?? [], {
        nextCursor: res.data.nextCursor ?? null,
        hasMore: res.data.hasMore ?? false,
      });
    } catch { /* silencieux */ }
    finally { setLoadingMore(false); }
  };

  // ── Recherche : aller jusqu'au message (en chargeant l'historique au besoin) ──
  const [showSearch, setShowSearch] = useState(false);
  const flashMessage = (id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return false;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('sat-flash');
    void el.offsetWidth; // relance l'animation si on clique deux fois
    el.classList.add('sat-flash');
    return true;
  };
  const jumpToMessage = async (target: ChatMessage) => {
    const convId = target.conversationId || currentConversationId;
    if (!convId) return;
    setShowSearch(false);
    const has = () => (useChatStore.getState().messagesByConversationId[convId] ?? []).some((m) => m.id === target.id);
    // Au plus 20 pages d'historique (1 000 messages) : au-delà, on prévient
    for (let i = 0; i < 20 && !has(); i++) {
      const pagination = useChatStore.getState().paginationByConversationId[convId];
      if (!pagination?.hasMore || !pagination.nextCursor) break;
      try {
        const res = await api.get(`/conversations/${convId}/messages`, { params: { cursor: pagination.nextCursor } });
        prependMessages(convId, res.data.messages ?? [], { nextCursor: res.data.nextCursor ?? null, hasMore: res.data.hasMore ?? false });
      } catch { break; }
    }
    if (!has()) { toast('Ce message est trop ancien pour être affiché', 'error'); return; }
    setTimeout(() => {
      if (!flashMessage(target.id)) toast('Ce message est masqué sur cet appareil', 'error');
    }, 60);
  };

  // ── Suppression : pour moi (masquage local) / pour tous (serveur) ──
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (currentUser?.id) setHiddenIds(getHiddenMessageIds(currentUser.id));
  }, [currentUser]);

  const deleteForMe = (messageId: string) => {
    if (!currentUser) return;
    setHiddenIds(hideMessageForMe(currentUser.id, messageId));
  };

  const deleteForAll = (messageId: string) => {
    if (!socket) return;
    socket.emit('delete_message', { messageId });
  };

  // ── Transférer ──
  const [forwardTarget, setForwardTarget] = useState<ChatMessage | null>(null);

  // ── Messages importants (étoile), propres à l'utilisateur ──
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [showStarred, setShowStarred] = useState(false);

  useEffect(() => {
    setStarredIds(new Set());
    setShowStarred(false);
    if (!currentConversationId) return;
    let cancelled = false;
    api.get<{ message: { id: string } }[]>('/starred', { params: { conversationId: currentConversationId } })
      .then((r) => { if (!cancelled) setStarredIds(new Set(r.data.map((s) => s.message.id))); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [currentConversationId]);

  const setStar = async (messageId: string, star: boolean) => {
    // Affichage immédiat, annulé si le serveur refuse
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (star) next.add(messageId); else next.delete(messageId);
      return next;
    });
    try {
      if (star) await api.post(`/starred/${messageId}`);
      else await api.delete(`/starred/${messageId}`);
    } catch (err) {
      setStarredIds((prev) => {
        const next = new Set(prev);
        if (star) next.delete(messageId); else next.add(messageId);
        return next;
      });
      toast(apiErrorMessage(err, 'Action impossible'), 'error');
    }
  };

  // ── Surnom local (édité depuis le panneau contact) ──
  const handleAliasChange = (newAlias: string) => {
    if (!currentUser || !currentConv) return;
    const other = getOtherUser(currentConv);
    if (!other) return;
    setLocalAlias(currentUser.id, other.id, newAlias);
    setAliasMap((prev) => ({ ...prev, [other.id]: newAlias.trim() }));
  };

  // Recherche lancée depuis les infos du contact / du groupe : sur téléphone et
  // tablette le panneau couvre la discussion, on le ferme pour voir les résultats.
  const openSearchFromPanel = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setShowContactPanel(false);
      setShowGroupPanel(false);
    }
    setShowSearch(true);
  };

  // ── Group panel ──
  const openGroupPanel = async () => {
    if (!currentConv || currentConv.type !== 'GROUP') return;
    try {
      const res = await api.get(`/conversations/${currentConv.id}`);
      setGroupDetail(res.data);
      setShowGroupPanel(true);
    } catch (err) {
      toast(apiErrorMessage(err, 'Impossible d\'ouvrir les infos du groupe'), 'error');
    }
  };

  const refreshGroupDetail = async () => {
    if (!currentConv) return;
    const [convs, detail] = await Promise.all([
      api.get('/conversations'),
      api.get(`/conversations/${currentConv.id}`),
    ]);
    setConversations(convs.data);
    setGroupDetail(detail.data);
  };

  // ─────────────────────────────────────────────────────────────────────────────

  const convPlaceholder = currentConv?.type === 'GROUP'
    ? `Envoyer un message dans ${getTitle(currentConv)}`
    : currentConv ? `Message à ${getTitle(currentConv)}` : 'Écrire un message...';
  const visibleMessages = useMemo(() => currentMessages.filter((m) => !hiddenIds.has(m.id)), [currentMessages, hiddenIds]);
  // Callbacks stables : les messages (mémoïsés) ne se redessinent pas à chaque
  // frappe, indicateur « écrit… » ou changement de présence.
  const onReplyMessage = useStableCallback((m: ChatMessage) => { setReplyTo(m); inputRef.current?.focus(); });
  const onToggleStarMessage = useStableCallback((m: ChatMessage) => setStar(m.id, !starredIds.has(m.id)));

  return (
    <div className="flex w-full h-full overflow-hidden" style={{ color: 'var(--sat-text)' }}>

      {/* ── COL 1 : Liste des conversations (240px) ── */}
      <ConversationList
        conversations={conversations}
        unreadCounts={unreadCounts}
        currentConversationId={currentConversationId}
        currentUserId={currentUser?.id}
        loadingConvs={loadingConvs}
        friends={friends}
        getOtherUser={getOtherUser}
        getTitle={getTitle}
        isOnline={isOnline}
        onSelect={(id) => { setCurrentConversationId(id); setMobileShowChat(true); }}
        className={mobileShowChat ? 'hidden md:flex' : 'flex'}
      />

      {/* ── COL 2 : Zone principale du chat ── */}
      <section className={cx('flex-1 flex-col overflow-hidden min-w-0', mobileShowChat ? 'flex' : 'hidden md:flex')} style={{ background: 'var(--sat-main)', ...convAccentStyle(convPrefs.bubble) }}>
        {!currentConversationId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center" style={{ background: 'var(--sat-surface)' }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--sat-faint)' }}>
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div>
                <p className="font-bold text-base">Aucune conversation sélectionnée</p>
                <p className="text-sm mt-1" style={{ color: 'var(--sat-muted)' }}>Choisis une conversation ou ajoute des amis</p>
              </div>
            </div>
          </div>
        ) : lockedOut ? (
          <LockedConversation onBack={() => setMobileShowChat(false)} />
        ) : (
          <>
            {/* ── Header conversation ── */}
            <div className="h-14 md:h-12 px-3 md:px-4 flex items-center gap-2 md:gap-3 flex-shrink-0"
              style={{ borderBottom: '1px solid var(--sat-border)', background: 'var(--sat-main)', boxShadow: '0 1px 0 var(--sat-border)', paddingTop: 'env(safe-area-inset-top)' }}>
              <MobileBackButton onClick={() => setMobileShowChat(false)} label="Retour aux conversations" />
              {currentConv && (
                <ChatHeader
                  currentConv={currentConv}
                  getOtherUser={getOtherUser}
                  getTitle={getTitle}
                  isOnline={isOnline}
                  lastSeenById={lastSeenById}
                  openGroupPanel={openGroupPanel}
                  onToggleContact={() => setShowContactPanel((v) => !v)}
                />
              )}
            </div>

            {showSearch && currentConversationId && (
              <ChatSearch conversationId={currentConversationId} onJump={jumpToMessage} onClose={() => setShowSearch(false)} />
            )}

            <div className="relative flex-1 min-h-0 flex flex-col">
            <div ref={scrollRef} onScroll={handleMessagesScroll} className="flex-1 overflow-y-auto px-3 md:px-5 py-4 space-y-0.5"
              style={wallpaperStyle(convPrefs.wallpaper)}>
              {error && (
                <div className="mx-1 mb-3 px-3 py-2 rounded-lg text-xs" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', color: '#B3261E' }}>
                  {error}
                </div>
              )}
              {loadingMsgs && (
                <MessagesSkeleton />
              )}
              {!loadingMsgs && currentMessages.length === 0 && (
                <div className="px-4 py-16 text-center">
                  <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center"
                    style={{ background: 'var(--sat-surface)' }}>
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--sat-faint)' }}>
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  </div>
                  <p className="font-bold text-base mb-1">Début de votre conversation</p>
                  <p className="text-sm" style={{ color: 'var(--sat-muted)' }}>
                    Envoie le premier message à <strong>{currentConv ? getTitle(currentConv) : ''}</strong> !
                  </p>
                </div>
              )}

              {/* Charger l'historique plus ancien */}
              {!loadingMsgs && currentConversationId && paginationByConversationId[currentConversationId]?.hasMore && (
                <div className="flex justify-center pb-2">
                  <button onClick={loadOlderMessages} disabled={loadingMore}
                    className="px-4 py-1.5 rounded-full text-xs font-semibold transition disabled:opacity-50"
                    style={{ background: 'var(--sat-surface)', border: '1px solid var(--sat-border-2)', color: 'var(--sat-muted)' }}>
                    {loadingMore ? 'Chargement…' : '↑ Afficher les messages précédents'}
                  </button>
                </div>
              )}


              {visibleMessages.map((msg, i) => (
                <div key={msg.id} id={`msg-${msg.id}`} className="rounded-lg">
                {unreadMarker?.convId === currentConversationId && unreadMarker.messageId === msg.id && (
                  <UnreadDivider count={unreadMarker.count} />
                )}
                <MessageItem
                  msg={msg}
                  prevMsg={visibleMessages[i - 1]}
                  nextMsg={visibleMessages[i + 1]}
                  currentUserId={currentUser?.id}
                  currentConv={currentConv}
                  aliasMap={aliasMap}
                  convPrefs={convPrefs}
                  isEditing={editingId === msg.id}
                  editContent={editingId === msg.id ? editContent : ''}
                  setEditContent={setEditContent}
                  setEditingId={setEditingId}
                  submitEdit={submitEdit}
                  reactionPicker={reactionPicker === msg.id ? reactionPicker : null}
                  setReactionPicker={setReactionPicker}
                  toggleReaction={toggleReaction}
                  onReply={onReplyMessage}
                  setDeleteTarget={setDeleteTarget}
                  starred={starredIds.has(msg.id)}
                  onToggleStar={onToggleStarMessage}
                  onForward={setForwardTarget}
                  socket={socket}
                />
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
            {!nearBottom && (
              <ScrollToBottomButton count={newWhileAway}
                onClick={() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); setNewWhileAway(0); }} />
            )}
            </div>

            {/* ── Zone de saisie — Discord style ── */}
            <ChatComposer
              socket={socket}
              currentConversationId={currentConversationId}
              currentConv={currentConv}
              currentUserId={currentUser?.id}
              replyTo={replyTo}
              setReplyTo={setReplyTo}
              typingUsers={typingUsers}
              convPlaceholder={convPlaceholder}
              setError={setError}
              inputRef={inputRef}
            />
          </>
        )}
      </section>

      {/* ── Dialogue de suppression ── */}
      {deleteTarget && (
        <DeleteMessageDialog
          canDeleteForAll={deleteTarget.sender?.id === currentUser?.id}
          onDeleteForMe={() => deleteForMe(deleteTarget.id)}
          onDeleteForAll={() => deleteForAll(deleteTarget.id)}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {/* ── Transfert vers d'autres discussions ── */}
      {forwardTarget && (
        <ForwardDialog
          message={forwardTarget}
          conversations={conversations}
          getOtherUser={getOtherUser}
          getTitle={getTitle}
          socket={socket}
          onClose={() => setForwardTarget(null)}
        />
      )}

      {/* ── Messages importants de la discussion ── */}
      {showStarred && currentConversationId && (
        <StarredDialog
          conversationId={currentConversationId}
          aliasMap={aliasMap}
          onUnstar={(id) => setStar(id, false)}
          onClose={() => setShowStarred(false)}
        />
      )}

      {/* ── Panneau contact (DM, façon WhatsApp) ── */}
      {showContactPanel && !lockedOut && currentConv?.type === 'DM' && currentUser && (() => {
        const other = getOtherUser(currentConv);
        if (!other) return null;
        return (
          <SidePanelFrame onClose={() => setShowContactPanel(false)}>
          <ContactPanel
            conversationId={currentConv.id}
            currentUserId={currentUser.id}
            contact={other}
            online={isOnline(other.id)}
            alias={aliasMap[other.id] || ''}
            onAliasChange={handleAliasChange}
            onClose={() => setShowContactPanel(false)}
            onSearch={openSearchFromPanel}
            onShowStarred={() => setShowStarred(true)}
            friends={friends}
          />
          </SidePanelFrame>
        );
      })()}

      {/* ── Panel groupe ── */}
      {showGroupPanel && groupDetail && currentConv && (
        <SidePanelFrame onClose={() => setShowGroupPanel(false)}>
        <GroupPanel
          conversationId={currentConv.id}
          name={groupDetail.name || ''}
          description={groupDetail.description}
          image={groupDetail.image}
          creatorId={groupDetail.creatorId}
          participants={groupDetail.participants}
          attachments={groupDetail.messages || []}
          currentUserId={currentUser?.id || ''}
          friends={friends}
          onClose={() => setShowGroupPanel(false)}
          onUpdated={refreshGroupDetail}
          onSearch={openSearchFromPanel}
          onShowStarred={() => setShowStarred(true)}
        />
        </SidePanelFrame>
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<PageLoader label="Chargement des messages..." />}>
      <ChatPageContent />
    </Suspense>
  );
}
