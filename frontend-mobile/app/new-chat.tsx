import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState, Loading } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { displayName } from '@/lib/format';
import type { ChatUser, Conversation } from '@/lib/types';

/** Amis ajoutés depuis moins de 7 jours : rangés à part, en tête. */
const RECENT_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Nouvelle discussion (bouton à côté de la recherche, dans Discussions) : choisir un ami pour
 * lui écrire, les derniers ajoutés en premier. Créer un groupe reste possible
 * depuis la première ligne.
 */
export default function NewChatScreen() {
  const [friends, setFriends] = useState<ChatUser[] | null>(null);
  const [query, setQuery] = useState('');
  const [opening, setOpening] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    api<ChatUser[]>('/friends')
      .then((list) =>
        setFriends([...list].sort((a, b) => (b.friendsSince ?? '').localeCompare(a.friendsSince ?? ''))),
      )
      .catch(() => setFriends([]));
  }, []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (friends ?? []).filter((f) => !q || displayName(f).toLowerCase().includes(q));
    const since = now - RECENT_MS;
    const isRecent = (f: ChatUser) => !!f.friendsSince && new Date(f.friendsSince).getTime() > since;
    const recent = list.filter(isRecent);
    const others = list.filter((f) => !isRecent(f));
    return [
      ...(recent.length ? [{ header: 'Ajoutés récemment' }, ...recent] : []),
      ...(others.length ? [{ header: recent.length ? 'Tous tes amis' : 'Tes amis' }, ...others] : []),
    ] as (ChatUser | { header: string })[];
  }, [friends, query, now]);

  const open = async (user: ChatUser) => {
    setOpening(user.id);
    try {
      const conv = await api<Conversation>('/conversations/dm', { body: { userId: user.id } });
      router.replace({ pathname: '/chat/[id]', params: { id: conv.id } });
    } catch {
      setOpening(null);
    }
  };

  if (!friends) return <Loading />;

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => ('header' in r ? `h-${r.header}` : r.id)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}
      ListHeaderComponent={
        <View>
          <View style={styles.search}>
            <Icon name="search" size={18} color={Colors.faint} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Rechercher un ami"
              placeholderTextColor={Colors.faint}
              style={styles.searchInput}
              autoFocus={false}
            />
          </View>
          <Pressable
            onPress={() => router.replace('/new-group')}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
            accessibilityRole="button"
          >
            <View style={styles.groupIcon}>
              <Icon name="people-outline" size={22} color="#fff" />
            </View>
            <Text style={styles.name}>Nouveau groupe</Text>
          </Pressable>
        </View>
      }
      renderItem={({ item }) =>
        'header' in item ? (
          <Text style={styles.section}>{item.header}</Text>
        ) : (
          <Pressable
            onPress={() => open(item)}
            disabled={!!opening}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
            accessibilityRole="button"
            accessibilityLabel={`Écrire à ${displayName(item)}`}
          >
            <Avatar user={item} size={44} />
            <Text style={styles.name} numberOfLines={1}>
              {displayName(item)}
            </Text>
            {opening === item.id ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <Icon name="chatbubble-outline" size={20} color={Colors.faint} />
            )}
          </Pressable>
        )
      }
      ListEmptyComponent={
        <EmptyState
          icon="people-outline"
          title={query ? 'Aucun ami trouvé' : 'Aucun ami'}
          text={query ? 'Essaie un autre nom.' : 'Ajoute des amis depuis l’onglet Amis pour leur écrire ici.'}
        />
      }
    />
  );
}

const styles = themedStyles(() => ({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.sidebar,
  },
  searchInput: { flex: 1, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text },
  section: {
    fontSize: 12,
    fontFamily: Fonts.bold,
    color: Colors.faint,
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  groupIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1, fontSize: 16, color: Colors.text, fontFamily: Fonts.semibold },
}));
