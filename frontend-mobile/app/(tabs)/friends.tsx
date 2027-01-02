import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Icon } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/avatar';
import { Button, EmptyState, Segmented } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { displayName, formatLastSeen } from '@/lib/format';
import type { ChatUser, Conversation, FriendSuggestion, Friendship } from '@/lib/types';
import { loadConversations, refreshFriendRequests } from '@/hooks/use-realtime';
import { usePresenceStore } from '@/store/presence';

type Tab = 'friends' | 'requests' | 'add';

/** Pourquoi cette personne est proposée : deux raisons au plus, la plus forte d'abord. */
function suggestionReason(s: FriendSuggestion) {
  const parts: string[] = [];
  const m = s.mutualFriends;
  if (m.count === 1) parts.push(`Ami en commun : ${m.preview[0] ? displayName(m.preview[0]) : '1 personne'}`);
  else if (m.count > 1) parts.push(`${m.count} amis en commun`);
  if (s.sharedGroups.count > 0)
    parts.push(`${s.sharedGroups.count} groupe${s.sharedGroups.count > 1 ? 's' : ''} en commun`);
  const c = s.sharedCommunities;
  if (c.count === 1) parts.push(`Membre de ${c.names[0]}`);
  else if (c.count > 1) parts.push(`${c.count} communautés en commun`);
  return parts.slice(0, 2).join(' · ');
}

/** Avatars superposés des amis en commun. */
function MutualAvatars({ users }: { users: ChatUser[] }) {
  if (!users.length) return null;
  return (
    <View style={styles.mutual}>
      {users.map((u, i) => (
        <View key={u.id} style={[styles.mutualItem, i > 0 && { marginLeft: -6 }]}>
          <Avatar user={u} size={16} ring="none" />
        </View>
      ))}
    </View>
  );
}

function UserRow({
  user,
  subtitle,
  subtitlePrefix,
  right,
  onPress,
}: {
  user: ChatUser;
  subtitle?: string;
  subtitlePrefix?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const online = usePresenceStore((s) => !!s.online[user.id]);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && onPress && { backgroundColor: Colors.hover }]}
    >
      <Avatar user={user} size={46} online={online} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {displayName(user)}
        </Text>
        {!!subtitle && (
          <View style={styles.subRow}>
            {subtitlePrefix}
            <Text style={[styles.sub, { flexShrink: 1 }]} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        )}
      </View>
      {right}
    </Pressable>
  );
}

export default function FriendsScreen() {
  const { data: session } = authClient.useSession();
  const myId = session?.user?.id;
  const onlineMap = usePresenceStore((s) => s.online);
  const lastSeen = usePresenceStore((s) => s.lastSeen);
  const [tab, setTab] = useState<Tab>('friends');
  const [friends, setFriends] = useState<ChatUser[]>([]);
  const [requests, setRequests] = useState<Friendship[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ChatUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<FriendSuggestion[]>([]);

  const load = useCallback(async () => {
    try {
      const [f, r] = await Promise.all([api<ChatUser[]>('/friends'), api<Friendship[]>('/friends/requests')]);
      setFriends(f);
      setRequests(r);
      if (myId) void refreshFriendRequests(myId);
    } catch {
      /* hors ligne */
    }
    // Les suggestions sont un bonus : une erreur ici ne bloque pas le reste
    api<FriendSuggestion[]>('/friends/suggestions')
      .then(setSuggestions)
      .catch(() => {});
  }, [myId]);

  const dismissSuggestion = (user: ChatUser) => {
    setSuggestions((prev) => prev.filter((s) => s.user.id !== user.id));
    api(`/friends/suggestions/${user.id}/dismiss`, { method: 'POST' }).catch(() => {});
  };

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Recherche avec un léger délai pendant la frappe
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const t = setTimeout(() => {
      api<ChatUser[]>(`/friends/search?q=${encodeURIComponent(q)}`)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const incoming = useMemo(
    () => requests.filter((r) => r.status === 'PENDING' && r.addresseeId === myId),
    [requests, myId],
  );
  const outgoing = useMemo(
    () => requests.filter((r) => r.status === 'PENDING' && r.requesterId === myId),
    [requests, myId],
  );
  const sortedFriends = useMemo(
    () =>
      [...friends].sort(
        (a, b) => Number(!!onlineMap[b.id]) - Number(!!onlineMap[a.id]) || displayName(a).localeCompare(displayName(b)),
      ),
    [friends, onlineMap],
  );

  const relation = (userId: string): 'friend' | 'sent' | 'received' | null => {
    if (friends.some((f) => f.id === userId)) return 'friend';
    if (outgoing.some((r) => r.addresseeId === userId)) return 'sent';
    if (incoming.some((r) => r.requesterId === userId)) return 'received';
    return null;
  };

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
      await load();
    } catch (e) {
      Alert.alert('Oups', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const openDm = (user: ChatUser) =>
    run(`dm-${user.id}`, async () => {
      const conv = await api<Conversation>('/conversations/dm', {
        body: { userId: user.id },
      });
      await loadConversations().catch(() => {});
      router.push({ pathname: '/chat/[id]', params: { id: conv.id } });
    });

  const confirmRemove = (user: ChatUser) =>
    Alert.alert(displayName(user), undefined, [
      { text: 'Envoyer un message', onPress: () => openDm(user) },
      {
        text: 'Retirer des amis',
        style: 'destructive',
        onPress: () => run(`rm-${user.id}`, () => api(`/friends/${user.id}`, { method: 'DELETE' })),
      },
      {
        text: 'Bloquer',
        style: 'destructive',
        onPress: () => run(`block-${user.id}`, () => api(`/friends/block/${user.id}`, { method: 'POST' })),
      },
      { text: 'Annuler', style: 'cancel' },
    ]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const header = (
    <View style={styles.header}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'friends', label: 'Amis' },
          { value: 'requests', label: 'Demandes', badge: incoming.length },
          { value: 'add', label: 'Ajouter' },
        ]}
      />
      {tab === 'add' && (
        <View style={styles.search}>
          <Icon name="search" size={18} color={Colors.faint} />
          <TextInput
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              setSearching(!!value.trim());
              if (!value.trim()) setResults([]);
            }}
            placeholder="Pseudo ou adresse e-mail exacte"
            placeholderTextColor={Colors.faint}
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      )}
    </View>
  );

  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />;

  if (tab === 'friends') {
    return (
      <FlatList
        data={sortedFriends}
        keyExtractor={(u) => u.id}
        ListHeaderComponent={header}
        refreshControl={refreshControl}
        contentContainerStyle={{ flexGrow: 1 }}
        renderItem={({ item }) => (
          <UserRow
            user={item}
            subtitle={onlineMap[item.id] ? 'en ligne' : formatLastSeen(lastSeen[item.id] ?? item.lastSeenAt)}
            onPress={() => openDm(item)}
            right={
              <Pressable
                hitSlop={6}
                onPress={() => confirmRemove(item)}
                style={({ pressed }) => [styles.more, pressed && { backgroundColor: Colors.hover }]}
                accessibilityLabel="Plus d'options"
              >
                <Icon name="ellipsis-horizontal" size={20} color={Colors.muted} />
              </Pressable>
            }
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="Pas encore d'amis"
            text="Recherche quelqu'un par son pseudo pour lui envoyer une demande."
            action={<Button title="Ajouter un ami" small onPress={() => setTab('add')} style={{ marginTop: 8 }} />}
          />
        }
      />
    );
  }

  if (tab === 'requests') {
    const data = [
      ...incoming.map((r) => ({ r, kind: 'in' as const })),
      ...outgoing.map((r) => ({ r, kind: 'out' as const })),
    ];
    return (
      <FlatList
        data={data}
        keyExtractor={(d) => d.r.id}
        ListHeaderComponent={header}
        refreshControl={refreshControl}
        contentContainerStyle={{ flexGrow: 1 }}
        renderItem={({ item: { r, kind } }) =>
          kind === 'in' ? (
            <UserRow
              user={r.requester}
              subtitle="Veut t'ajouter en ami"
              right={
                <View style={styles.actions}>
                  <Button
                    title="Accepter"
                    small
                    loading={busy === `acc-${r.id}`}
                    onPress={() =>
                      run(`acc-${r.id}`, () =>
                        api(`/friends/requests/${r.id}/accept`, {
                          method: 'POST',
                        }),
                      )
                    }
                  />
                  <Pressable
                    hitSlop={8}
                    style={styles.decline}
                    onPress={() =>
                      run(`dec-${r.id}`, () =>
                        api(`/friends/requests/${r.id}/decline`, {
                          method: 'POST',
                        }),
                      )
                    }
                  >
                    <Icon name="close" size={18} color={Colors.muted} />
                  </Pressable>
                </View>
              }
            />
          ) : (
            <UserRow user={r.addressee} subtitle="Demande envoyée · en attente" />
          )
        }
        ListEmptyComponent={<EmptyState icon="mail-open-outline" title="Aucune demande en attente" />}
      />
    );
  }

  const addButton = (user: ChatUser, withIcon = true) => {
    const rel = relation(user.id);
    return rel === 'friend' ? (
      <Button title="Message" small variant="secondary" onPress={() => openDm(user)} />
    ) : rel === 'sent' ? (
      <Text style={styles.pending}>Envoyée</Text>
    ) : (
      <Button
        title={rel === 'received' ? 'Accepter' : 'Ajouter'}
        icon={withIcon ? 'person-add-outline' : undefined}
        small
        loading={busy === `add-${user.id}`}
        onPress={() => run(`add-${user.id}`, () => api('/friends/requests', { body: { addresseeId: user.id } }))}
      />
    );
  };

  // Sans recherche en cours : suggestions (amis en commun, groupes, communautés)
  if (!query.trim() && suggestions.length > 0) {
    return (
      <FlatList
        data={suggestions}
        keyExtractor={(s) => s.user.id}
        ListHeaderComponent={
          <>
            {header}
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Tu les connais peut-être</Text>
              <Text style={styles.sectionText}>D&apos;après tes amis, tes groupes et tes communautés.</Text>
            </View>
          </>
        }
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        contentContainerStyle={{ flexGrow: 1 }}
        renderItem={({ item }) => (
          <UserRow
            user={item.user}
            subtitle={suggestionReason(item)}
            subtitlePrefix={<MutualAvatars users={item.mutualFriends.preview} />}
            right={
              <View style={styles.actions}>
                {addButton(item.user, false)}
                {relation(item.user.id) === null && (
                  <Pressable
                    hitSlop={8}
                    style={styles.decline}
                    accessibilityLabel={`Ne plus suggérer ${displayName(item.user)}`}
                    onPress={() => dismissSuggestion(item.user)}
                  >
                    <Icon name="close" size={18} color={Colors.muted} />
                  </Pressable>
                )}
              </View>
            }
          />
        )}
      />
    );
  }

  return (
    <FlatList
      data={query.trim() ? results : []}
      keyExtractor={(u) => u.id}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1 }}
      renderItem={({ item }) => <UserRow user={item} subtitle={item.bio || undefined} right={addButton(item)} />}
      ListEmptyComponent={
        query.trim() && !searching ? (
          <EmptyState icon="search" title="Aucun utilisateur trouvé" text="Vérifie l'orthographe du pseudo." />
        ) : (
          <EmptyState icon="person-add-outline" title="Trouve tes amis" text="Tape un pseudo ou une adresse e-mail." />
        )
      }
    />
  );
}

const styles = themedStyles(() => ({
  header: { paddingHorizontal: 16, paddingVertical: 12, gap: 14 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border2,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: Fonts.regular,
    color: Colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  name: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  sub: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  mutual: { flexDirection: 'row' },
  mutualItem: { borderRadius: 10, borderWidth: 2, borderColor: Colors.bg },
  sectionHead: { paddingHorizontal: 16, paddingBottom: 4 },
  sectionTitle: {
    fontSize: 12,
    fontFamily: Fonts.bold,
    color: Colors.faint,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  sectionText: {
    fontSize: 12,
    fontFamily: Fonts.regular,
    color: Colors.faint,
    marginTop: 2,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  decline: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.sidebar,
    alignItems: 'center',
    justifyContent: 'center',
  },
  more: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  pending: { fontSize: 13, color: Colors.faint, fontFamily: Fonts.semibold },
}));
