import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/icon';
import { Avatar } from '@/components/avatar';
import { Badge, Button, EmptyState, Loading } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { authClient } from '@/lib/auth-client';
import { conversationTitle, formatListDate, messagePreview, otherParticipant } from '@/lib/format';
import { isMuted, type Conversation } from '@/lib/types';
import { ChoiceSheet } from '@/components/choice-sheet';
import { conversationChoices, MUTE_CHOICES, updateConversationSettings } from '@/lib/conversation-settings';
import { loadConversations } from '@/hooks/use-realtime';
import { useChatStore } from '@/store/chat';
import { useConvPrefsStore } from '@/store/conv-prefs';
import { useDraftStore } from '@/store/drafts';
import { usePresenceStore } from '@/store/presence';

function ConversationRow({ conv, myId, onLongPress }: { conv: Conversation; myId?: string; onLongPress: (c: Conversation) => void }) {
  const unread = useChatStore((s) => s.unread[conv.id] ?? 0);
  const typing = useChatStore((s) => (s.typing[conv.id]?.length ?? 0) > 0);
  const other = conv.type === 'DM' ? otherParticipant(conv, myId) : undefined;
  const online = usePresenceStore((s) => (other ? !!s.online[other.id] : false));
  const last = conv.messages?.[0];
  const alias = useConvPrefsStore((s) => (other ? s.aliases[other.id] : undefined));
  const title = alias || conversationTitle(conv, myId);
  const draft = useDraftStore((s) => s.drafts[conv.id]);
  const muted = isMuted(conv.mySettings);
  const pinned = !!conv.mySettings?.pinnedAt && !conv.mySettings?.archivedAt;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: conv.id } })}
      onLongPress={() => onLongPress(conv)}
      delayLongPress={350}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
    >
      {other ? (
        <Avatar user={other} online={online} size={52} />
      ) : (
        <Avatar name={title} image={conv.image} size={52} />
      )}
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <View style={styles.rowTitleWrap}>
            {conv.type === 'GROUP' && <Icon name="people" size={14} color={Colors.muted} />}
            <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
          </View>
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
          {muted && <Icon name="notifications-off-outline" size={15} color={Colors.faint} />}
          {pinned && <Icon name="pin-outline" size={15} color={Colors.faint} />}
          {muted && unread > 0 ? (
            <View style={styles.mutedBadge}><Text style={styles.mutedBadgeText}>{unread > 99 ? '99+' : unread}</Text></View>
          ) : (
            <Badge count={unread} />
          )}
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
  const [showArchived, setShowArchived] = useState(false);
  const [menuConv, setMenuConv] = useState<Conversation | null>(null);
  const [muteConv, setMuteConv] = useState<Conversation | null>(null);

  const archivedCount = useMemo(() => conversations.filter((c) => c.mySettings?.archivedAt).length, [conversations]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Épinglées en haut ; archivées à part (sauf pendant une recherche)
    const base = conversations
      .filter((c) => q || (showArchived ? !!c.mySettings?.archivedAt : !c.mySettings?.archivedAt))
      .map((c, i) => ({ c, i, pin: c.mySettings?.pinnedAt && !c.mySettings?.archivedAt ? Date.parse(c.mySettings.pinnedAt) : 0 }))
      .sort((a, b) => (b.pin - a.pin) || (a.i - b.i))
      .map((x) => x.c);
    if (!q) return base;
    return base.filter((c) => {
      const other = c.type === 'DM' ? otherParticipant(c, myId) : undefined;
      const alias = other ? aliases[other.id] : undefined;
      return [alias, conversationTitle(c, myId)].some((t) => t?.toLowerCase().includes(q));
    });
  }, [conversations, query, myId, aliases, showArchived]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await loadConversations().catch(() => {});
    setRefreshing(false);
  }, []);

  const onChoose = (key: string) => {
    const c = menuConv;
    if (!c) return;
    if (key === 'pin') updateConversationSettings(c.id, { pinned: !c.mySettings?.pinnedAt });
    else if (key === 'unmute') updateConversationSettings(c.id, { mute: 'off' });
    else if (key === 'mute') setTimeout(() => setMuteConv(c), 250);
    else if (key === 'archive') updateConversationSettings(c.id, { archived: !c.mySettings?.archivedAt });
  };

  return (
    <View style={{ flex: 1 }}>
      <ChoiceSheet
        visible={!!menuConv}
        title={menuConv ? conversationTitle(menuConv, myId) : ''}
        choices={menuConv ? conversationChoices(menuConv) : []}
        onChoose={onChoose}
        onClose={() => setMenuConv(null)}
      />
      <ChoiceSheet
        visible={!!muteConv}
        title="Mettre en sourdine"
        subtitle="Tu ne recevras plus de notifications pour cette discussion."
        choices={MUTE_CHOICES}
        onChoose={(k) => muteConv && updateConversationSettings(muteConv.id, { mute: k as '8h' | '1w' | 'always' })}
        onClose={() => setMuteConv(null)}
      />
      {!loaded ? (
        <Loading />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <ConversationRow conv={item} myId={myId} onLongPress={setMenuConv} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />}
          contentContainerStyle={filtered.length ? undefined : { flexGrow: 1 }}
          ListHeaderComponent={
            <View>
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
                <Icon name="add" size={14} color={Colors.primary} style={{ marginLeft: 1 }} />
              </Pressable>
            </View>
            {!query && (showArchived || archivedCount > 0) && (
              <Pressable
                onPress={() => setShowArchived((v) => !v)}
                style={({ pressed }) => [styles.archivedRow, pressed && { backgroundColor: Colors.hover }]}
              >
                <Icon name={showArchived ? 'chevron-back' : 'archive-outline'} size={20} color={Colors.muted} />
                <Text style={styles.archivedText}>{showArchived ? 'Retour aux discussions' : 'Archivées'}</Text>
                {!showArchived && <Text style={styles.archivedCount}>{archivedCount}</Text>}
              </Pressable>
            )}
            </View>
          }
          ListEmptyComponent={
            query ? (
              <EmptyState icon="search" title="Aucun résultat" />
            ) : showArchived ? (
              <EmptyState icon="archive-outline" title="Aucune discussion archivée" />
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
  header: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.sidebar,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text },
  newGroup: {
    width: 48,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 12 },
  rowBody: { flex: 1, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border, paddingBottom: 12 },
  rowTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowTitle: { flexShrink: 1, fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  rowDate: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint },
  rowPreview: { flex: 1, fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  draftLabel: { color: Colors.error, fontFamily: Fonts.semibold },
  mutedBadge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: Colors.faint, alignItems: 'center', justifyContent: 'center' },
  mutedBadgeText: { color: '#fff', fontSize: 11, fontFamily: Fonts.bold },
  archivedRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 28, paddingVertical: 12 },
  archivedText: { flex: 1, fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },
  archivedCount: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.primary },
  typing: { color: Colors.primary, fontFamily: Fonts.italic },
}));
