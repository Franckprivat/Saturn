'use client';

import { useEffect, useRef } from 'react';
import type { Socket } from 'socket.io-client';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { prefetchIceConfig } from '@/lib/iceServers';
import { useChatStore, type ChatMessage, type Conversation, type MessageReaction } from '@/store/chatStore';
import { useBadgeStore } from '@/store/badgeStore';
import { useActivityStore } from '@/store/activityStore';
import { usePresenceStore } from '@/store/presenceStore';

/**
 * Pont global socket → store, monté une seule fois dans AppShell.
 *
 * - Rejoint les rooms de TOUTES les conversations de l'utilisateur : les
 *   messages, éditions, suppressions, réactions et reçus de lecture arrivent
 *   en temps réel même quand la conversation n'est pas ouverte (compteurs
 *   non-lus fiables, aperçus de la sidebar à jour — façon WhatsApp).
 * - Si un message arrive pour une conversation inconnue (nouveau DM/groupe
 *   créé par quelqu'un d'autre), la liste est rechargée puis la room rejointe.
 */
export function useGlobalChatEvents(socket: Socket | null) {
  const joinedRef = useRef<Set<string>>(new Set());
  const refreshingRef = useRef(false);
  // Nos propres messages (transférés vers une autre discussion, envoyés depuis
  // un autre appareil) ne comptent pas comme non lus
  const myIdRef = useRef<string | null>(null);
  useEffect(() => {
    authClient.getSession().then(({ data }) => { myIdRef.current = data?.user?.id ?? null; }).catch(() => {});
  }, []);

  // Config TURN prête avant le premier appel (entrant ou sortant)
  useEffect(() => { if (socket) prefetchIceConfig(); }, [socket]);

  useEffect(() => {
    if (!socket) return;
    const store = () => useChatStore.getState();

    const joinAll = (conversationIds: string[]) => {
      for (const id of conversationIds) {
        if (joinedRef.current.has(id)) continue;
        joinedRef.current.add(id);
        socket.emit('join_conversation', { conversationId: id });
      }
    };

    const loadConversations = async () => {
      try {
        const res = await api.get<Conversation[]>('/conversations');
        store().setConversations(res.data);
        joinAll(res.data.map((c) => c.id));
        // « Vu à… » initial de chaque contact (le live arrive ensuite par socket)
        for (const c of res.data) {
          for (const p of c.participants ?? []) {
            usePresenceStore.getState().seedLastSeen(p.user?.id, p.user?.lastSeenAt);
          }
        }
        // Rattrapage « distribué » : les messages reçus pendant qu'on était
        // hors ligne sont maintenant arrivés sur cet appareil.
        for (const c of res.data) {
          socket.emit('mark_delivered', { conversationId: c.id });
        }
      } catch { /* non connecté ou API indisponible */ }
    };

    const onNewMessage = async (msg: ChatMessage) => {
      const { conversations, currentConversationId } = store();
      const known = conversations.some((c) => c.id === msg.conversationId);

      store().addMessage(msg.conversationId, msg);

      // Statut « distribué » : le message vient d'arriver sur cet appareil
      // (le serveur ignore nos propres messages, pas besoin de filtrer ici)
      socket.emit('mark_delivered', { conversationId: msg.conversationId });

      // Conversation inconnue → un nouveau DM/groupe vient d'être créé pour nous
      if (!known && !refreshingRef.current) {
        refreshingRef.current = true;
        await loadConversations();
        refreshingRef.current = false;
      }

      // Compteur non-lu : uniquement pour les DM/groupes qu'on n'est pas en train de lire
      const isViewing =
        typeof window !== 'undefined' &&
        window.location.pathname.startsWith('/chat') &&
        msg.conversationId === currentConversationId;
      const inList = store().conversations.some((c) => c.id === msg.conversationId);
      const mine = !!myIdRef.current && msg.sender?.id === myIdRef.current;
      if (inList && !isViewing && !mine) store().incrementUnread(msg.conversationId);
    };

    const onEdited = (msg: ChatMessage) =>
      store().updateMessage(msg.conversationId, msg.id, { content: msg.content, editedAt: msg.editedAt });

    const onDeleted = ({ messageId, conversationId }: { messageId: string; conversationId: string }) =>
      store().updateMessage(conversationId, messageId, {
        deletedAt: new Date().toISOString(),
        content: '',
        fileUrl: null,
        fileName: null,
        fileType: null,
      });

    const onReaction = ({ messageId, conversationId, reactions }: { messageId: string; conversationId?: string; reactions: MessageReaction[] }) => {
      if (conversationId) store().updateMessage(conversationId, messageId, { reactions });
    };

    const onRead = ({ conversationId, userId, readAt }: { conversationId: string; userId: string; readAt: string }) =>
      store().markConversationRead(conversationId, userId, readAt);

    const onDelivered = ({ conversationId, userId, deliveredAt }: { conversationId: string; userId: string; deliveredAt: string }) =>
      store().markConversationDelivered(conversationId, userId, deliveredAt);

    // Sondage : nouveaux votes
    const onPoll = ({ conversationId, messageId, votes }: { conversationId: string; messageId: string; votes: ChatMessage['pollVotes'] }) =>
      store().updateMessage(conversationId, messageId, { pollVotes: votes });

    // Messages éphémères arrivés à échéance : effacés partout
    const onExpired = ({ conversationId, messageIds }: { conversationId: string; messageIds: string[] }) =>
      store().removeMessages(conversationId, messageIds);

    // Réglage commun changé (messages éphémères)
    const onConvUpdated = ({ conversationId, ...patch }: { conversationId: string } & Partial<Conversation>) =>
      store().patchConversation(conversationId, patch);

    // Badges temps réel : demandes d'amis
    const onFriendRequest = () => useBadgeStore.getState().incrementFriendRequests();
    const onFriendUpdate = () => {
      useBadgeStore.getState().refreshFriendRequests();
      void useActivityStore.getState().refresh();
    };

    socket.on('new_message', onNewMessage);
    socket.on('message_edited', onEdited);
    socket.on('message_deleted', onDeleted);
    socket.on('reaction_updated', onReaction);
    socket.on('messages_read', onRead);
    socket.on('messages_delivered', onDelivered);
    socket.on('poll_updated', onPoll);
    socket.on('messages_expired', onExpired);
    socket.on('conversation_updated', onConvUpdated);
    socket.on('friend_request', onFriendRequest);
    socket.on('friend_request_update', onFriendUpdate);

    // Chargement initial + re-join après reconnexion (les rooms sont perdues)
    loadConversations();
    const onReconnect = () => {
      joinedRef.current.clear();
      loadConversations();
    };
    socket.on('connect', onReconnect);

    return () => {
      socket.off('new_message', onNewMessage);
      socket.off('message_edited', onEdited);
      socket.off('message_deleted', onDeleted);
      socket.off('reaction_updated', onReaction);
      socket.off('messages_read', onRead);
      socket.off('messages_delivered', onDelivered);
      socket.off('poll_updated', onPoll);
      socket.off('messages_expired', onExpired);
      socket.off('conversation_updated', onConvUpdated);
      socket.off('friend_request', onFriendRequest);
      socket.off('friend_request_update', onFriendUpdate);
      socket.off('connect', onReconnect);
    };
  }, [socket]);
}
