import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Icon } from '@/components/ui/icon';

import { EmptyState } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { makeConvTheme } from '@/lib/conv-theme';
import { displayName, formatDayLabel, formatTime, messagePreview } from '@/lib/format';
import type { ChatMessage } from '@/lib/types';
import { useConvPrefs, useConvPrefsStore } from '@/store/conv-prefs';

/** Recherche dans une discussion, ou liste de ses messages épinglés ou importants (étoile). */
export default function ConversationMessagesScreen() {
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: 'search' | 'pinned' | 'starred' }>();
  const starred = mode === 'starred';
  // Liste fixe (épinglés ou importants), sans champ de recherche
  const pinned = mode === 'pinned' || starred;
  const theme = makeConvTheme(useConvPrefs(id).bubble);
  const aliases = useConvPrefsStore((s) => s.aliases);

  const [query, setQuery] = useState('');
  const [pinnedList, setPinnedList] = useState<ChatMessage[] | null>(null);
  /** Dernière recherche reçue, avec le texte cherché. */
  const [found, setFound] = useState<{ q: string; list: ChatMessage[]; error?: string } | null>(null);
  const [pinnedError, setPinnedError] = useState('');

  useEffect(() => {
    if (!pinned) return;
    api<{ message: ChatMessage }[]>(
      starred ? `/starred?conversationId=${encodeURIComponent(id)}` : `/conversations/${id}/messages/pinned`,
    )
      .then((list) => setPinnedList(list.map((p) => p.message)))
      .catch((e: Error) => setPinnedError(e.message || 'Erreur'));
  }, [id, pinned, starred]);

  // Recherche côté serveur, 300 ms après la dernière frappe
  const term = query.trim();
  useEffect(() => {
    if (pinned || term.length < 2) return;
    let cancelled = false;
    const t = setTimeout(() => {
      api<ChatMessage[]>(`/conversations/${id}/messages/search?q=${encodeURIComponent(term)}`)
        .then((list) => !cancelled && setFound({ q: term, list }))
        .catch((e: Error) => !cancelled && setFound({ q: term, list: [], error: e.message || 'Erreur' }));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [id, pinned, term]);

  const searchReady = found?.q === term;
  const results = pinned ? pinnedList : term.length >= 2 && searchReady ? found.list : [];
  const loading = pinned ? !pinnedList && !pinnedError : term.length >= 2 && !searchReady;
  const error = pinned ? pinnedError : searchReady ? (found.error ?? '') : '';

  const q = query.trim().toLowerCase();

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <Stack.Screen options={{ title: starred ? 'Messages importants' : pinned ? 'Messages épinglés' : 'Rechercher', headerTintColor: theme.accent }} />
      {!pinned && (
        <View style={styles.searchBar}>
          <Icon name="search" size={18} color={Colors.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher dans la discussion"
            placeholderTextColor={Colors.faint}
            style={styles.searchInput}
            autoFocus
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
      )}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 24 }} color={theme.accent} />
      ) : error ? (
        <EmptyState icon="alert-circle-outline" title="Chargement impossible" text={error} />
      ) : (
        <FlatList
          data={results ?? []}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            starred ? (
              <EmptyState
                icon="star-outline"
                title="Aucun message important"
                text="Appuie longuement sur un message et choisis « Marquer comme important » pour le retrouver ici."
              />
            ) : pinned ? (
              <EmptyState icon="pin-outline" title="Aucun message épinglé" text="Les messages épinglés sur le site apparaissent ici." />
            ) : q.length >= 2 ? (
              <EmptyState icon="search-outline" title="Aucun résultat" text={`Aucun message ne contient « ${query.trim()} ».`} />
            ) : (
              <Text style={styles.hint}>Tape au moins deux lettres.</Text>
            )
          }
          renderItem={({ item }) => (
            <View style={styles.item}>
              <View style={styles.itemHead}>
                <Text style={[styles.sender, { color: theme.accent }]} numberOfLines={1}>
                  {(item.sender && aliases[item.sender.id]) || displayName(item.sender)}
                </Text>
                <Text style={styles.date}>
                  {formatDayLabel(item.createdAt)} · {formatTime(item.createdAt)}
                </Text>
              </View>
              <Text style={styles.content}>
                <Highlight text={item.content || messagePreview(item, undefined)} query={pinned ? '' : q} color={theme.soft} />
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

/** Met en couleur le mot cherché dans le texte. */
function Highlight({ text, query, color }: { text: string; query: string; color: string }) {
  if (!query) return <>{text}</>;
  const lower = text.toLowerCase();
  const parts: { text: string; hit: boolean }[] = [];
  let from = 0;
  for (let at = lower.indexOf(query); at !== -1; at = lower.indexOf(query, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), hit: false });
    parts.push({ text: text.slice(at, at + query.length), hit: true });
    from = at + query.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), hit: false });
  return (
    <>
      {parts.map((p, i) =>
        p.hit ? (
          <Text key={i} style={{ backgroundColor: color, fontFamily: Fonts.bold }}>
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      )}
    </>
  );
}

const styles = themedStyles(() => ({
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 16,
    marginBottom: 0,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  searchInput: { flex: 1, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
  hint: { textAlign: 'center', color: Colors.faint, marginTop: 24, fontSize: 14, fontFamily: Fonts.regular },
  item: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    padding: 14,
    gap: 4,
  },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sender: { flex: 1, fontSize: 14, fontFamily: Fonts.bold },
  date: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint },
  content: { fontSize: 15, fontFamily: Fonts.regular, lineHeight: 21, color: Colors.text },
}));
