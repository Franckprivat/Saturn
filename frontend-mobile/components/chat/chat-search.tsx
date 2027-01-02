import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { displayName, formatListDate } from '@/lib/format';
import type { ChatMessage } from '@/lib/types';

interface Props {
  conversationId: string;
  top: number;
  onJump: (message: ChatMessage) => void;
  onClose: () => void;
}

/** Extrait du message centré sur ce qui est cherché, la correspondance en gras. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  const first = text.toLowerCase().indexOf(q);
  const start = first > 30 ? first - 20 : 0;
  const shown = (start ? '…' : '') + text.slice(start).replace(/\s+/g, ' ');
  const lower = shown.toLowerCase();
  const out: React.ReactNode[] = [];
  let i = 0;
  while (q && i < shown.length) {
    const at = lower.indexOf(q, i);
    if (at < 0) break;
    if (at > i) out.push(shown.slice(i, at));
    out.push(<Text key={at} style={styles.match}>{shown.slice(at, at + q.length)}</Text>);
    i = at + q.length;
  }
  out.push(shown.slice(i));
  return <Text style={styles.resultText} numberOfLines={2}>{out}</Text>;
}

/**
 * Recherche dans la discussion ouverte (comme WhatsApp) : champ en haut,
 * résultats par-dessus les messages ; un appui fait défiler jusqu'au message.
 */
export function ChatSearch({ conversationId, top, onJump, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ChatMessage[] | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);

  const onChangeQuery = (value: string) => {
    setQuery(value);
    const long = value.trim().length >= 2;
    setLoading(long);
    if (!long) setResults(null);
  };

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const t = setTimeout(() => {
      api<ChatMessage[]>(`/conversations/${conversationId}/messages/search?q=${encodeURIComponent(q)}`)
        .then((r) => !cancelled && setResults(r ?? []))
        .catch(() => !cancelled && setResults([]))
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, conversationId]);

  return (
    <View style={[styles.wrap, { paddingTop: top }]}>
      <View style={styles.bar}>
        <Icon name="search" size={18} color={Colors.muted} />
        <TextInput
          ref={inputRef}
          value={query}
          onChangeText={onChangeQuery}
          placeholder="Rechercher dans la discussion"
          placeholderTextColor={Colors.faint}
          style={styles.input}
          returnKeyType="search"
          onSubmitEditing={() => results?.[0] && onJump(results[0])}
          accessibilityLabel="Rechercher dans la discussion"
        />
        {loading && <ActivityIndicator size="small" color={Colors.primaryText} />}
        <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Fermer la recherche">
          <Text style={styles.cancel}>Annuler</Text>
        </Pressable>
      </View>

      {results && (
        <FlatList
          style={styles.results}
          data={results}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <Text style={styles.count}>
              {results.length === 0
                ? 'Aucun message trouvé'
                : results.length >= 30
                  ? '30 résultats les plus récents'
                  : `${results.length} résultat${results.length > 1 ? 's' : ''}`}
            </Text>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onJump(item)}
              style={({ pressed }) => [styles.result, pressed && { backgroundColor: Colors.hover }]}
            >
              <View style={styles.resultTop}>
                <Text style={styles.resultName} numberOfLines={1}>{displayName(item.sender)}</Text>
                <Text style={styles.resultDate}>{formatListDate(item.createdAt)}</Text>
              </View>
              <Highlight text={item.content} query={query} />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 20 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    elevation: 3,
  },
  input: { flex: 1, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text, paddingVertical: 0 },
  cancel: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.primaryText },
  results: { flex: 1, backgroundColor: Colors.bg, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg },
  count: { fontSize: 12, fontFamily: Fonts.semibold, color: Colors.muted, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 },
  result: { paddingHorizontal: 18, paddingVertical: 10, gap: 2 },
  resultTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  resultName: { flexShrink: 1, fontSize: 14, fontFamily: Fonts.bold, color: Colors.text },
  resultDate: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.muted },
  resultText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  match: { fontFamily: Fonts.bold, color: Colors.text },
}));
