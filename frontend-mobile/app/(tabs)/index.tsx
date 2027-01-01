import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/icon';
import { Avatar } from '@/components/avatar';
import { Badge, Button, EmptyState, Loading } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { authClient } from '@/lib/auth-client';
import { conversationTitle, formatListDate, messagePreview, otherParticipant } from '@/lib/format';
import type { Conversation } from '@/lib/types';
import { loadConversations } from '@/hooks/use-realtime';
import { useChatStore } from '@/store/chat';
import { useConvPrefsStore } from '@/store/conv-prefs';
import { useDraftStore } from '@/store/drafts';
import { usePresenceStore } from '@/store/presence';

function ConversationRow({ conv, myId }: { conv: Conversation; myId?: string }) {
  const unread = useChatStore((s) => s.unread[conv.id] ?? 0);
  const typing = useChatStore((s) => (s.typing[conv.id]?.length ?? 0) > 0);
  const other = conv.type === 'DM' ? otherParticipant(conv, myId) : undefined;
  const online = usePresenceStore((s) => (other ? !!s.online[other.id] : false));
  const last = conv.messages?.[0];
  const alias = useConvPrefsStore((s) => (other ? s.aliases[other.id] : undefined));
  const title = alias || conversationTitle(conv, myId);
  const draft = useDraftStore((s) => s.drafts[conv.id]);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: conv.id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
    >
      {other ? (
        <Avatar user={other} online={online} size={52} />
      ) : (
        <Avatar name={title} image={conv.image} size={52} />
      )}
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {conv.type === 'GROUP' && <Icon name="people" size={14} color={Colors.muted} />}{' '}
            {title}
          </Text>
          <Text style={[styles.rowDate, unread > 0 && { color: Colors.primary, fontFamily: Fonts.bold }]}>
            {formatListDate(last?.createdAt ?? conv.lastMessageAt ?? conv.createdAt)}
          </Text>
        </View>
        <View style={styles.rowTop}>
          <Text
            style={[styles.rowPreview, unread > 0 && { color: Colors.text, fontFamily: Fonts.semibold }, typing && styles.typing]}
            numberOfLines={1}
          >
            {typing ? 'écrit…' : draft ? (
              <>
                <Text style={styles.draftLabel}>Brouillon : </Text>
                {draft.replace(/\s+/g, ' ')}
              </>
            ) : messagePreview(last, myId)}
          </Text>
          <Badge count={unread} />
        </View>
      </View>
    </Pressable>
  );
}

export default function ConversationsScreen() {
  const { data: session } = authClient.useSession();
  const myId = session?.user?.id;
  const conversations = useChatStore((s) => s.conversations);
  const loaded = useChatStore((s) => s.loaded);
  const aliases = useConvPrefsStore((s) => s.aliases);
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const other = c.type === 'DM' ? otherParticipant(c, myId) : undefined;
      const alias = other ? aliases[other.id] : undefined;
      return [alias, conversationTitle(c, myId)].some((t) => t?.toLowerCase().includes(q));
    });
  }, [conversations, query, myId, aliases]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await loadConversations().catch(() => {});
    setRefreshing(false);
  }, []);

  return (
    <View style={{ flex: 1 }}>
      {!loaded ? (
        <Loading />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <ConversationRow conv={item} myId={myId} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />}
          contentContainerStyle={filtered.length ? undefined : { flexGrow: 1 }}
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.search}>
                <Icon name="search" size={18} color={Colors.faint} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Rechercher une discussion"
                  placeholderTextColor={Colors.faint}
                  style={styles.searchInput}
                  clearButtonMode="while-editing"
                />
              </View>
              <Pressable onPress={() => router.push('/new-group')} style={styles.newGroup} accessibilityLabel="Nouveau groupe">
                <Icon name="people-outline" size={20} color={Colors.primary} />
                <Icon name="add" size={14} color={Colors.primary} style={{ marginLeft: -4 }} />
              </Pressable>
            </View>
          }
          ListEmptyComponent={
            query ? (
              <EmptyState icon="search" title="Aucun résultat" />
            ) : (
              <EmptyState
                icon="chatbubbles-outline"
                title="Aucune discussion"
                text="Ajoute des amis puis démarre une discussion depuis l'onglet Amis."
                action={
                  <Button title="Trouver des amis" small onPress={() => router.push('/friends')} style={{ marginTop: 8 }} />
                }
              />
            )
          }
        />
      )}
    </View>
  );
}

const styles = themedStyles(() => ({
  header: { flexDirection: 'row', gap: 10, padding: 12, paddingBottom: 6 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.sidebar,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text },
  newGroup: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rowBody: { flex: 1, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border, paddingBottom: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowTitle: { flex: 1, fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  rowDate: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint },
  rowPreview: { flex: 1, fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  draftLabel: { color: Colors.error, fontFamily: Fonts.semibold },
  typing: { color: Colors.primary, fontFamily: Fonts.italic },
}));
