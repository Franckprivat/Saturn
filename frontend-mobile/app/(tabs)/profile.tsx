import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Avatar } from '@/components/avatar';
import { SettingsCard, SettingsRow } from '@/components/settings';
import { Loading } from '@/components/ui';
import { Colors, Radius } from '@/constants/theme';
import { api } from '@/lib/api';
import { SERVER_URL } from '@/lib/config';
import { useDeviceSessions } from '@/lib/devices';
import type { ChatUser, Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/** Onglet « Profil » : carte de visite, raccourcis et accès aux paramètres. */
export default function ProfileScreen() {
  const profile = useSessionStore((s) => s.profile);
  const setProfile = useSessionStore((s) => s.setProfile);

  useEffect(() => {
    if (!profile) api<Profile>('/users/me').then(setProfile).catch(() => {});
  }, [profile, setProfile]);

  if (!profile) return <Loading />;
  return <ProfileHome profile={profile} />;
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`;
}

function ProfileHome({ profile }: { profile: Profile }) {
  const insets = useSafeAreaInsets();
  const { sessions } = useDeviceSessions();
  const [friends, setFriends] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      api<ChatUser[]>('/friends')
        .then((f) => setFriends(f.length))
        .catch(() => {});
    }, []),
  );

  // Le lien n'est utile que vers un vrai serveur, pas vers l'adresse locale de développement
  const siteLink = SERVER_URL.startsWith('https://') ? `\n${SERVER_URL}` : '';
  const shareProfile = () =>
    Share.share({ message: `Ajoute-moi sur Saturn : mon pseudo est « ${profile.nickname} ».${siteLink}` });
  const invite = () =>
    Share.share({ message: `Je suis sur Saturn, une messagerie pour discuter entre proches. Rejoins-moi !${siteLink}` });

  return (
    <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Text style={styles.pillText}>Paramètres</Text>
        </Pressable>
      </View>

      <View style={styles.hero}>
        <View>
          <Pressable
            onPress={() => router.push('/settings/edit-profile')}
            style={styles.bubble}
            accessibilityLabel="Modifier ton statut"
          >
            <Text style={[styles.bubbleText, !profile.bio && { color: Colors.faint }]} numberOfLines={2}>
              {profile.bio || 'Quoi de neuf ?'}
            </Text>
            <View style={styles.bubbleTail} />
          </Pressable>
          <Avatar user={profile} size={104} />
        </View>
        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={2}>
            {profile.nickname}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {profile.email}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/settings/edit-profile')}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Ionicons name="pencil" size={18} color={Colors.text} />
          <Text style={styles.actionText}>Modifier</Text>
        </Pressable>
        <Pressable
          onPress={shareProfile}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Ionicons name="share-outline" size={18} color={Colors.text} />
          <Text style={styles.actionText}>Partager</Text>
        </Pressable>
      </View>

      <SettingsCard>
        <SettingsRow
          href="/settings/devices"
          icon="laptop-outline"
          label="Appareils connectés"
          value={sessions ? plural(sessions.length, 'appareil', 'appareils') : undefined}
          last
        />
      </SettingsCard>

      <SettingsCard>
        <SettingsRow
          href="/friends"
          icon="people-outline"
          label="Amis"
          value={friends != null ? String(friends) : undefined}
        />
        <SettingsRow href="/new-group" icon="chatbubbles-outline" label="Nouveau groupe" last />
      </SettingsCard>

      <SettingsCard>
        <SettingsRow onPress={invite} icon="heart-outline" label="Inviter un proche" last />
      </SettingsCard>

      <Text style={styles.footnote}>
        <Text style={{ fontWeight: '700' }}>Paramètres</Text> (notifications, confidentialité, questions fréquentes,
        déconnexion) se trouve en haut de cet écran.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingBottom: 32, gap: 18 },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end' },
  pill: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  pillText: { fontSize: 16, fontWeight: '600', color: Colors.text },
  hero: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, paddingTop: 48 },
  bubble: {
    position: 'absolute',
    bottom: 96,
    left: 56,
    zIndex: 1,
    width: 170,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  bubbleText: { fontSize: 14, color: Colors.text },
  bubbleTail: {
    position: 'absolute',
    bottom: -6,
    left: 18,
    width: 12,
    height: 12,
    backgroundColor: Colors.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    transform: [{ rotate: '45deg' }],
  },
  identity: { flex: 1, paddingBottom: 14, gap: 4 },
  name: { fontSize: 26, fontWeight: '800', color: Colors.text },
  email: { fontSize: 15, color: Colors.muted },
  actions: { flexDirection: 'row', gap: 12 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  actionText: { fontSize: 16, fontWeight: '700', color: Colors.text },
  footnote: { fontSize: 13, color: Colors.faint, textAlign: 'center', paddingHorizontal: 12, lineHeight: 19 },
});
