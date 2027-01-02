import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Forward, Search, Users } from 'lucide-react-native';
import { Avatar } from '@/components/ui/avatar';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { conversationTitle, otherParticipant } from '@/lib/format';
import { emitWithAck } from '@/lib/socket';
import type { Conversation } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/** Même limite que le serveur (MessagesService.MAX_FORWARD_TARGETS). */
const MAX_TARGETS = 5;

/** Transférer un message vers une ou plusieurs discussions (cinq au plus). */
export default function ForwardScreen() {
  const { messageId, preview } = useLocalSearchParams<{ messageId: string; preview?: string }>();
  const insets = useSafeAreaInsets();
  const myId = useSessionStore((s) => s.profile?.id);
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api<Conversation[]>('/conversations')
      .then((list) => setConversations(list.filter((c) => c.type === 'DM' || c.type === 'GROUP')))
      .catch(() => setConversations([]));
  }, []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = conversations ?? [];
    return q ? list.filter((c) => conversationTitle(c, myId).toLowerCase().includes(q)) : list;
  }, [conversations, myId, query]);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_TARGETS ? p : [...p, id]));

  const send = async () => {
    setSending(true);
    try {
      await emitWithAck('forward_message', { messageId, conversationIds: picked });
      router.back();
    } catch (e) {
      Alert.alert('Transfert impossible', (e as Error).message);
      setSending(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Transférer' }} />
      {!!preview && (
        <Text style={styles.preview} numberOfLines={2}>
          {preview}
        </Text>
      )}
      <View style={styles.search}>
        <Search size={16} color={Colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher"
          placeholderTextColor={Colors.faint}
          style={styles.searchInput}
        />
      </View>

      {conversations === null ? (
        <ActivityIndicator color={Colors.primaryText} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ paddingBottom: 12 }}
          ListEmptyComponent={<Text style={styles.empty}>Aucune discussion.</Text>}
          renderItem={({ item: c }) => {
            const on = picked.includes(c.id);
            return (
              <Pressable onPress={() => toggle(c.id)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}>
                {c.type === 'GROUP' ? (
                  <View style={styles.groupIcon}>
                    <Users size={20} color={Colors.primaryText} />
                  </View>
                ) : (
                  <Avatar user={otherParticipant(c, myId)} size={44} />
                )}
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {conversationTitle(c, myId)}
                </Text>
                <View style={[styles.check, on && styles.checkOn]}>{on && <Check size={14} color="#fff" strokeWidth={3} />}</View>
              </Pressable>
            );
          }}
        />
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          onPress={send}
          disabled={!picked.length || sending}
          style={[styles.sendBtn, (!picked.length || sending) && { opacity: 0.5 }]}
        >
          <Forward size={18} color="#fff" />
          <Text style={styles.sendText}>
            {sending
              ? 'Envoi…'
              : picked.length > 1
                ? `Transférer dans ${picked.length} discussions`
                : picked.length
                  ? 'Transférer'
                  : `Choisis jusqu'à ${MAX_TARGETS} discussions`}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: Colors.bg },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  groupIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { flex: 1, fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  empty: { textAlign: 'center', color: Colors.muted, marginTop: 40 },
  preview: {
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    fontSize: 14,
    fontFamily: Fonts.regular,
    color: Colors.muted,
  },
  footer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: 14,
  },
  sendText: { color: '#fff', fontSize: 15, fontFamily: Fonts.bold },
}));
