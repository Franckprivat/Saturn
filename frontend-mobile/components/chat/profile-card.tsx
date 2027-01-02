import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { UserPlus, UserRound } from 'lucide-react-native';
import { Avatar } from '@/components/ui/avatar';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { formatTime } from '@/lib/format';
import type { ProfileCardMeta } from '@/lib/profile-share';
import type { ChatMessage } from '@/lib/types';

/** Carte de contact envoyée dans une discussion (« Envoyer mon profil »). */
export function ProfileCard({ message, mine, onLongPress }: { message: ChatMessage; mine: boolean; onLongPress: () => void }) {
  const meta = message.metadata as ProfileCardMeta | null | undefined;
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');

  if (!meta?.token) return null;

  const add = async () => {
    setState('busy');
    try {
      await api(`/profile-share/${meta.token}/add`, { method: 'POST' });
      setState('sent');
    } catch {
      setState('error');
    }
  };

  return (
    <View style={[styles.line, mine ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' }]}>
      <Pressable onLongPress={onLongPress} delayLongPress={300} style={styles.card}>
        <View style={styles.head}>
          <Avatar user={meta} size={48} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.kicker}>CONTACT SATURN</Text>
            <Text style={styles.name} numberOfLines={1}>{meta.nickname}</Text>
            {meta.bio ? <Text style={styles.bio} numberOfLines={1}>{meta.bio}</Text> : null}
          </View>
        </View>
        <View style={styles.actions}>
          <Pressable
            onPress={() => router.push({ pathname: '/u/[token]', params: { token: meta.token } })}
            style={[styles.btn, styles.btnSoft]}
          >
            <UserRound size={14} color={Colors.text} />
            <Text style={styles.btnSoftText}>Voir</Text>
          </Pressable>
          {!mine && (
            <Pressable onPress={add} disabled={state === 'busy' || state === 'sent'} style={[styles.btn, styles.btnMain, state !== 'idle' && state !== 'error' && { opacity: 0.7 }]}>
              <UserPlus size={14} color="#fff" />
              <Text style={styles.btnMainText}>
                {state === 'sent' ? 'Envoyée' : state === 'busy' ? '…' : state === 'error' ? 'Réessayer' : 'Ajouter'}
              </Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.time}>{formatTime(message.createdAt)}</Text>
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => ({
  line: { flexDirection: 'row', paddingHorizontal: 12, marginTop: 6 },
  card: {
    width: 260,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    padding: 12,
    gap: 10,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kicker: { fontSize: 10, fontFamily: Fonts.bold, letterSpacing: 1, color: Colors.faint },
  name: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  bio: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.muted },
  actions: { flexDirection: 'row', gap: 8 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: Radius.md, paddingVertical: 9 },
  btnSoft: { backgroundColor: Colors.hover },
  btnSoftText: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.text },
  btnMain: { backgroundColor: Colors.primary },
  btnMainText: { fontSize: 13, fontFamily: Fonts.bold, color: '#fff' },
  time: { fontSize: 11, fontFamily: Fonts.regular, color: Colors.faint, alignSelf: 'flex-end', marginTop: -4 },
}));
