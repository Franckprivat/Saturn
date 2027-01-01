import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Avatar, AVATAR_BACKDROP } from '@/components/avatar';
import { Icon } from '@/components/icon';
import { Button, Loading, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api, uploadFile } from '@/lib/api';
import { avatarColors } from '@/lib/media';
import { AVATAR_COLORS, DICEBEAR_STYLES, dicebearUrl, isDicebear, makeSeeds } from '@/lib/profile-options';
import type { Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/**
 * Modifier le profil, comme le panneau « Profil » du site : photo importée,
 * avatar généré (DiceBear) ou initiale sur une couleur, pseudo et statut.
 */
export default function EditProfileScreen() {
  const profile = useSessionStore((s) => s.profile);
  if (!profile) return <Loading />;
  return <EditForm key={profile.id} profile={profile} />;
}

function EditForm({ profile }: { profile: Profile }) {
  const setProfile = useSessionStore((s) => s.setProfile);
  const [nickname, setNickname] = useState(profile.nickname ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [image, setImage] = useState<string | null>(profile.image ?? null);
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor || AVATAR_COLORS[0]);
  const [diceStyle, setDiceStyle] = useState(DICEBEAR_STYLES[0].key);
  const [seeds, setSeeds] = useState(makeSeeds);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Première variante basée sur le pseudo, comme sur le site
  const diceList = useMemo(() => [nickname.trim() || profile.email, ...seeds], [nickname, profile.email, seeds]);

  const dirty =
    nickname.trim() !== (profile.nickname ?? '') ||
    bio.trim() !== (profile.bio ?? '') ||
    image !== (profile.image ?? null) ||
    avatarColor !== (profile.avatarColor || AVATAR_COLORS[0]);

  const save = async () => {
    if (!nickname.trim()) {
      Alert.alert('Pseudo requis', 'Ton pseudo ne peut pas être vide.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api<Profile>('/users/me', {
        method: 'PATCH',
        body: { nickname: nickname.trim(), bio: bio.trim(), image, avatarColor },
      });
      setProfile({ ...profile, ...updated });
      router.back();
    } catch (e) {
      Alert.alert('Enregistrement impossible', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const importPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setUploading(true);
    try {
      const type = asset.mimeType || 'image/jpeg';
      const uploaded = await uploadFile({ uri: asset.uri, name: asset.fileName || 'avatar.jpg', type });
      setImage(uploaded.url);
    } catch (e) {
      Alert.alert('Photo non importée', (e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const preview = { ...profile, nickname: nickname.trim() || profile.nickname, image, avatarColor };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Modifier le profil' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.preview}>
          <Avatar user={preview} size={110} />
          <Text style={styles.previewHint}>
            {image ? (isDicebear(image) ? 'Avatar généré' : 'Photo importée') : 'Initiale sur ta couleur'}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Photo de profil</Text>
          <View style={styles.photoActions}>
            <Pressable
              onPress={importPhoto}
              disabled={uploading}
              style={({ pressed }) => [styles.chipButton, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              {uploading ? <ActivityIndicator size="small" color={Colors.primary} /> : <Icon name="camera-outline" size={17} color={Colors.text} />}
              <Text style={styles.chipButtonText}>{uploading ? 'Envoi…' : 'Importer une photo'}</Text>
            </Pressable>
            {image && (
              <Pressable onPress={() => setImage(null)} hitSlop={8} accessibilityRole="button">
                <Text style={styles.remove}>Retirer</Text>
              </Pressable>
            )}
          </View>
          {!image && (
            <>
              <Text style={styles.subLabel}>Couleur de l’avatar</Text>
              <View style={styles.colors}>
                {AVATAR_COLORS.map((c) => {
                  const [c1, c2] = avatarColors(c);
                  const active = avatarColor === c;
                  return (
                    <Pressable
                      key={c}
                      onPress={() => setAvatarColor(c)}
                      accessibilityRole="button"
                      accessibilityLabel="Choisir cette couleur"
                      accessibilityState={{ selected: active }}
                      style={[styles.colorRing, active && { borderColor: Colors.primary }]}
                    >
                      <View style={[styles.color, { backgroundColor: c1, backgroundImage: `linear-gradient(135deg, ${c1}, ${c2})` }]} />
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Avatar généré</Text>
              <Text style={styles.hint}>Choisis un style, puis une variante.</Text>
            </View>
            <Pressable onPress={() => setSeeds(makeSeeds())} hitSlop={8} accessibilityRole="button">
              <Text style={styles.regen}>Régénérer</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {DICEBEAR_STYLES.map(({ key, label }) => (
              <Pressable
                key={key}
                onPress={() => setDiceStyle(key)}
                style={[styles.styleChip, diceStyle === key && { backgroundColor: Colors.primary }]}
                accessibilityRole="button"
                accessibilityState={{ selected: diceStyle === key }}
              >
                <Text style={[styles.styleChipText, diceStyle === key && { color: '#fff' }]}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.diceGrid}>
            {diceList.map((seed, i) => {
              const url = dicebearUrl(diceStyle, seed);
              const active = image === url;
              return (
                <Pressable
                  key={`${diceStyle}-${seed}-${i}`}
                  onPress={() => setImage(url)}
                  accessibilityRole="button"
                  accessibilityLabel={i === 0 ? 'Avatar basé sur ton pseudo' : `Variante ${i + 1}`}
                  style={[styles.dice, { backgroundImage: AVATAR_BACKDROP.gradient }, active && { borderColor: Colors.primary }]}
                >
                  <Image source={{ uri: url }} style={styles.diceImage} contentFit="contain" transition={120} />
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <TextField label="Pseudo" value={nickname} onChangeText={setNickname} maxLength={50} autoCapitalize="none" autoCorrect={false} />
          <TextField
            label="Statut"
            value={bio}
            onChangeText={setBio}
            maxLength={300}
            multiline
            placeholder="Quoi de neuf ?"
            style={{ minHeight: 80, paddingTop: 12, textAlignVertical: 'top' }}
          />
        </View>
        <Button title="Enregistrer" onPress={save} loading={saving} disabled={!dirty || uploading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  preview: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  previewHint: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  label: { fontSize: 12, fontFamily: Fonts.semibold, color: Colors.muted, textTransform: 'uppercase', letterSpacing: 1 },
  subLabel: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted },
  hint: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, marginTop: 2 },
  photoActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  chipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.hover,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipButtonText: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.text },
  remove: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.error },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colorRing: { padding: 2, borderRadius: 22, borderWidth: 2, borderColor: 'transparent' },
  color: { width: 34, height: 34, borderRadius: 17 },
  regen: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.primary },
  styleChip: { backgroundColor: Colors.hover, borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 7 },
  styleChipText: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted },
  diceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dice: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: AVATAR_BACKDROP.color,
    borderWidth: 2,
    borderColor: 'transparent',
    padding: 6,
  },
  diceImage: { flex: 1 },
}));
