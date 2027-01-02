import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Icon } from '@/components/ui/icon';

import { Avatar } from '@/components/ui/avatar';
import { Button, EmptyState, ErrorText, Loading } from '@/components/ui';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { displayName } from '@/lib/format';
import type { ChatUser, Conversation } from '@/lib/types';
import { loadConversations } from '@/hooks/use-realtime';

/** Ajout d'amis à un groupe (POST /conversations/:id/members). */
export default function AddMembersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [candidates, setCandidates] = useState<ChatUser[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api<ChatUser[]>('/friends'), api<Conversation>(`/conversations/${id}`)])
      .then(([friends, group]) => {
        const inGroup = new Set(group.participants.map((p) => p.user.id));
        setCandidates(friends.filter((f) => !inGroup.has(f.id)));
      })
      .catch((e: Error) => {
        setError(e.message);
        setCandidates([]);
      });
  }, [id]);

  const toggle = (userId: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });

  const add = async () => {
    if (!selected.size) return;
    setSaving(true);
    setError('');
    try {
      await api(`/conversations/${id}/members`, { method: 'POST', body: { memberIds: [...selected] } });
      await loadConversations().catch(() => {});
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!candidates) return <Loading />;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={candidates}
        keyExtractor={(u) => u.id}
        contentContainerStyle={{ flexGrow: 1, paddingVertical: 8 }}
        renderItem={({ item }) => {
          const on = selected.has(item.id);
          return (
            <Pressable
              onPress={() => toggle(item.id)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <Avatar user={item} size={42} />
              <Text style={styles.name} numberOfLines={1}>
                {displayName(item)}
              </Text>
              <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? Colors.primary : Colors.faint} />
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState icon="people-outline" title="Tous tes amis sont déjà là" text="Ajoute d'autres amis pour les inviter dans ce groupe." />
        }
      />
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <ErrorText>{error}</ErrorText>
        <Button
          title={selected.size ? `Ajouter (${selected.size})` : 'Ajouter'}
          onPress={add}
          loading={saving}
          disabled={!selected.size}
        />
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  name: { flex: 1, fontSize: 16, color: Colors.text, fontFamily: Fonts.semibold },
  footer: {
    padding: 16,
    gap: 8,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
}));
