import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/avatar';
import { SettingsCard, SettingsRow } from '@/components/ui/settings';
import { Loading } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api, uploadFile } from '@/lib/api';
import { ChoiceSheet } from '@/components/ui/choice-sheet';
import { useCirclePhotoPicker } from '@/components/profile/circle-crop';
import { SERVER_URL } from '@/lib/config';
import { useDeviceSessions } from '@/lib/devices';
import { memberSince } from '@/lib/profile-options';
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
  const setProfile = useSessionStore((s) => s.setProfile);
  const photoPicker = useCirclePhotoPicker();
  const [photoMenu, setPhotoMenu] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);

  /** Prendre, choisir ou supprimer la photo : appliqué tout de suite, comme sur les messageries mobiles. */
  const changePhoto = async (key: string) => {
    try {
      let image: string | null = null;
      if (key !== 'remove') {
        const photo = await photoPicker.pick(key === 'camera' ? 'camera' : 'library');
        if (!photo) return;
        setSavingPhoto(true);
        image = (await uploadFile(photo)).url;
      } else {
        setSavingPhoto(true);
      }
      const updated = await api<Profile>('/users/me', { method: 'PATCH', body: { image } });
      setProfile({ ...profile, ...updated, image });
    } catch (e) {
      Alert.alert('Photo non modifiée', (e as Error).message);
    } finally {
      setSavingPhoto(false);
    }
  };
  const { sessions } = useDeviceSessions();
  const [friends, setFriends] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      api<ChatUser[]>('/friends')
        .then((f) => setFriends(f.length))
        .catch(() => {});
    }, []),
  );

  const fullName = `${profile.firstName ?? ''} ${profile.lastName ?? ''}`.trim();
  const linkCount = Object.values(profile.socialLinks ?? {}).filter((v) => v?.trim()).length;

  // Le lien n'est utile que vers un vrai serveur, pas vers l'adresse locale de développement
  const siteLink = SERVER_URL.startsWith('https://') ? `\n${SERVER_URL}` : '';
  // QR code, lien, image, envoi dans une discussion, scanner
  const shareProfile = () => router.push('/share-profile');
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
          <Pressable
            onPress={() => setPhotoMenu(true)}
            accessibilityRole="button"
            accessibilityLabel="Modifier la photo de profil"
            style={({ pressed }) => [pressed && { opacity: 0.8 }, savingPhoto && { opacity: 0.5 }]}
            disabled={savingPhoto}
          >
            <Avatar user={profile} size={104} />
            <View style={styles.cameraBadge}>
              <Icon name="camera-outline" size={16} color="#fff" />
            </View>
          </Pressable>
        </View>
        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={2}>
            {profile.nickname}
          </Text>
          {/* Trois lignes au plus : la bulle du statut reste au-dessus du nom */}
          <Text style={fullName ? styles.fullName : styles.email} numberOfLines={1}>
            {fullName || profile.email}
          </Text>
          {profile.createdAt ? (
            <Text style={styles.since} numberOfLines={1}>
              Membre depuis {memberSince(profile.createdAt)}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/settings/edit-profile')}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Icon name="pencil" size={18} color={Colors.text} />
          <Text style={styles.actionText}>Modifier</Text>
        </Pressable>
        <Pressable
          onPress={shareProfile}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Icon name="share-outline" size={18} color={Colors.text} />
          <Text style={styles.actionText}>Partager</Text>
        </Pressable>
      </View>

      <SettingsCard>
        <SettingsRow
          href="/settings/links"
          icon="link-outline"
          label="Mes liens"
          value={linkCount ? String(linkCount) : 'Aucun'}
        />
        <SettingsRow href="/settings/appearance" icon="color-palette-outline" label="Apparence" />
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
        <Text style={{ fontFamily: Fonts.bold }}>Paramètres</Text> (compte, notifications, confidentialité, questions
        fréquentes, déconnexion) se trouve en haut de cet écran.
      </Text>
      <ChoiceSheet
        visible={photoMenu}
        title="Modifier la photo de profil"
        choices={[
          { key: 'camera', label: 'Prendre une photo', icon: 'camera-outline' },
          { key: 'library', label: 'Choisir une photo', icon: 'image-outline' },
          ...(profile.image ? [{ key: 'remove', label: 'Supprimer la photo', icon: 'trash-outline' as const, danger: true }] : []),
        ]}
        onChoose={(k) => setTimeout(() => void changePhoto(k), 300)}
        onClose={() => setPhotoMenu(false)}
      />
      {photoPicker.element}
    </ScrollView>
  );
}

const styles = themedStyles(() => ({
  container: { paddingHorizontal: 20, paddingBottom: 40, gap: 20 },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end' },
  pill: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  pillText: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  hero: { flexDirection: 'row', alignItems: 'flex-end', gap: 20, paddingTop: 64 },
  cameraBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    borderWidth: 3,
    borderColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    position: 'absolute',
    // Au-dessus de la photo, avec un vrai écart : la pointe ne la touche pas
    bottom: 118,
    left: 40,
    zIndex: 1,
    width: 170,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  bubbleText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.text },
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
  identity: { flex: 1, paddingBottom: 12, gap: 6 },
  name: { fontSize: 26, fontFamily: Fonts.headingBold, color: Colors.text },
  fullName: { fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  since: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint },
  email: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.muted },
  actions: { flexDirection: 'row', gap: 14 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingVertical: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  actionText: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
  footnote: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, textAlign: 'center', paddingHorizontal: 12, lineHeight: 19 },
}));
