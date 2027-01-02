import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { Icon } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState, Segmented } from '@/components/ui';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { formatListDate, formatTime } from '@/lib/format';

/**
 * Journal d'appels : le même que sur le site (GET /calls, enregistré par le
 * serveur pour chaque compte). Un appel passé depuis le PC apparaît ici.
 * Fonctionne aussi dans Expo Go : ce n'est qu'une liste.
 */
export interface CallEntry {
  id: string;
  type: 'audio' | 'video';
  direction: 'incoming' | 'outgoing';
  status: 'answered' | 'missed';
  duration?: number | null;
  withName: string;
  withNickname?: string | null;
  withImage?: string | null;
  conversationId?: string | null;
  createdAt: string;
}

type Filter = 'all' | 'missed';

function formatDuration(s: number) {
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
}

function CallRow({ call, onDelete }: { call: CallEntry; onDelete: (c: CallEntry) => void }) {
  const missed = call.status === 'missed';
  const outgoing = call.direction === 'outgoing';
  const name = call.withNickname || call.withName;
  const label = missed ? (outgoing ? 'Sans réponse' : 'Manqué') : outgoing ? 'Sortant' : 'Entrant';
  const date = formatListDate(call.createdAt);
  const time = formatTime(call.createdAt);
  return (
    <Pressable
      onPress={() => call.conversationId && router.push({ pathname: '/chat/[id]', params: { id: call.conversationId } })}
      onLongPress={() => onDelete(call)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
      accessibilityLabel={`${call.type === 'video' ? 'Appel vidéo' : 'Appel audio'} ${label.toLowerCase()}, ${name}`}
    >
      <Avatar name={name} image={call.withImage} size={48} />
      <View style={styles.rowBody}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.name, missed && !outgoing && { color: Colors.error }]} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.meta}>
            <Icon
              name={outgoing ? 'arrow-up-outline' : 'arrow-down-outline'}
              size={14}
              color={missed ? Colors.error : outgoing ? Colors.primary : Colors.success}
              style={{ transform: [{ rotate: '45deg' }] }}
            />
            <Text style={styles.sub} numberOfLines={1}>
              {label}
              {call.duration ? ` · ${formatDuration(call.duration)}` : ''}
              {' · '}
              {date === time ? time : `${date}, ${time}`}
            </Text>
          </View>
        </View>
        <View style={styles.typeIcon}>
          <Icon
            name={call.type === 'video' ? 'videocam-outline' : 'call-outline'}
            size={21}
            color={missed && !outgoing ? Colors.error : Colors.primary}
          />
        </View>
      </View>
    </Pressable>
  );
}

export default function CallsScreen() {
  const navigation = useNavigation();
  const [calls, setCalls] = useState<CallEntry[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCalls(await api<CallEntry[]>('/calls'));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      setCalls((c) => c ?? []);
    }
  }, []);

  // Rechargé à chaque ouverture de l'onglet (un appel a pu être passé depuis le PC)
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const deleteOne = (call: CallEntry) =>
    Alert.alert('Supprimer cet appel ?', `Il disparaîtra aussi du journal du site.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          setCalls((list) => list?.filter((c) => c.id !== call.id) ?? null);
          await api(`/calls/${call.id}`, { method: 'DELETE' }).catch(() => load());
        },
      },
    ]);

  const clearAll = useCallback(
    () =>
      Alert.alert('Effacer le journal ?', 'Tous tes appels seront supprimés, ici et sur le site.', [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Effacer',
          style: 'destructive',
          onPress: async () => {
            setCalls([]);
            await api('/calls', { method: 'DELETE' }).catch(() => load());
          },
        },
      ]),
    [load],
  );

  const hasCalls = !!calls?.length;
  useFocusEffect(
    useCallback(() => {
      navigation.setOptions({
        headerRight: hasCalls
          ? () => (
              <Pressable onPress={clearAll} hitSlop={8} style={styles.clear} accessibilityLabel="Effacer le journal">
                <Text style={styles.clearText}>Effacer</Text>
              </Pressable>
            )
          : undefined,
      });
    }, [navigation, hasCalls, clearAll]),
  );

  const missedCount = useMemo(
    () => (calls ?? []).filter((c) => c.status === 'missed' && c.direction === 'incoming').length,
    [calls],
  );
  const shown = useMemo(
    () => (filter === 'missed' ? (calls ?? []).filter((c) => c.status === 'missed') : (calls ?? [])),
    [calls, filter],
  );

  return (
    <FlatList
      data={shown}
      keyExtractor={(c) => c.id}
      renderItem={({ item }) => <CallRow call={item} onDelete={deleteOne} />}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />}
      contentContainerStyle={shown.length ? { paddingBottom: 100 } : { flexGrow: 1 }}
      ListHeaderComponent={
        <View style={styles.header}>
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Tous' },
              { value: 'missed', label: 'Manqués', badge: missedCount || undefined },
            ]}
          />
          {hasCalls && <Text style={styles.hint}>Appuie sur un appel pour ouvrir la discussion, reste appuyé pour le supprimer.</Text>}
        </View>
      }
      ListEmptyComponent={
        calls === null ? undefined : error ? (
          <EmptyState icon="cloud-offline-outline" title="Journal indisponible" text={error} />
        ) : filter === 'missed' ? (
          <EmptyState icon="call-outline" title="Aucun appel manqué" text="Tu as répondu à tous tes appels." />
        ) : (
          <EmptyState
            icon="call-outline"
            title="Aucun appel"
            text="Tes appels audio et vidéo, depuis le téléphone ou le site, apparaîtront ici."
          />
        )
      }
    />
  );
}

const styles = themedStyles(() => ({
  header: { padding: 12, paddingBottom: 6, gap: 8 },
  hint: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16 },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingRight: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  name: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sub: { flex: 1, fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted },
  typeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
  },
  clear: { marginRight: 16 },
  clearText: { color: Colors.error, fontSize: 15, fontFamily: Fonts.semibold },
}));
