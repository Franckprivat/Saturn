import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Icon } from '@/components/icon';
import { Loading } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { api, uploadFile } from '@/lib/api';
import { WALLPAPER_PRESETS, findPreset, wallpaperLabel } from '@/lib/conv-theme';
import { mediaUrl } from '@/lib/media';
import type { Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/**
 * Apparence : fond par défaut de toutes les discussions, enregistré sur le
 * compte (même réglage que « Fond d'écran des discussions » sur le site).
 * Une discussion peut toujours avoir son propre fond (Infos du contact → Modifier).
 */
export default function AppearanceScreen() {
  const profile = useSessionStore((s) => s.profile);
  const setProfile = useSessionStore((s) => s.setProfile);
  const [busy, setBusy] = useState<string | null>(null);

  if (!profile) return <Loading />;
  const value = profile.chatWallpaper ?? null;
  const customImage = value?.startsWith('url:') ? mediaUrl(value.slice(4)) : undefined;

  const apply = async (next: string | null, key: string) => {
    if (busy) return;
    const previous = profile;
    setBusy(key);
    setProfile({ ...profile, chatWallpaper: next });
    try {
      await api<Profile>('/users/me', { method: 'PATCH', body: { chatWallpaper: next } });
    } catch (e) {
      setProfile(previous);
      Alert.alert('Fond non enregistré', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      const asset = !res.canceled ? res.assets[0] : undefined;
      if (!asset) return;
      setBusy('image');
      const type = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
      const uploaded = await uploadFile({ uri: asset.uri, name: asset.fileName || `fond.${type.split('/')[1]}`, type });
      setBusy(null);
      await apply(`url:${uploaded.url}`, 'image');
    } catch (e) {
      setBusy(null);
      Alert.alert('Image non importée', (e as Error).message);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Apparence' }} />
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.title}>Fond des discussions</Text>
          <Text style={styles.value}>{wallpaperLabel(value)}</Text>
        </View>
        <Text style={styles.hint}>
          S’applique à toutes tes discussions, ici et sur le site. Une discussion peut garder son propre fond.
        </Text>
        <View style={styles.tiles}>
          <Tile label="Par défaut" active={!value} onPress={() => apply(null, 'none')}>
            <Text style={styles.tileText}>Défaut</Text>
          </Tile>
          {WALLPAPER_PRESETS.map((p) => (
            <Tile
              key={p.id}
              label={p.label}
              active={findPreset(value)?.id === p.id}
              onPress={() => apply(`preset:${p.id}`, p.id)}
              style={{ backgroundColor: p.color, backgroundImage: p.image }}
            >
              {busy === p.id && <ActivityIndicator color={Colors.primary} />}
            </Tile>
          ))}
          <Tile label={customImage ? 'Changer l’image' : 'Importer une image'} active={!!customImage} onPress={pickImage} dashed={!customImage}>
            {customImage && <Image source={{ uri: customImage }} style={StyleSheet.absoluteFill} contentFit="cover" />}
            {busy === 'image' ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <Icon name={customImage ? 'create-outline' : 'add'} size={20} color={customImage ? '#fff' : Colors.muted} />
            )}
          </Tile>
        </View>
      </View>
    </ScrollView>
  );
}

function Tile({
  label,
  active,
  onPress,
  style,
  dashed,
  children,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  style?: object;
  dashed?: boolean;
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[
        styles.tile,
        style,
        dashed && { borderStyle: 'dashed', borderWidth: 1.5, borderColor: Colors.border2, backgroundColor: 'transparent' },
        active && { borderWidth: 2.5, borderColor: Colors.primary, borderStyle: 'solid' },
      ]}
    >
      {children}
      {active && (
        <View style={styles.tileCheck}>
          <Icon name="checkmark" size={10} color="#fff" />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  value: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.faint },
  hint: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted, lineHeight: 18 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  tile: {
    width: 64,
    aspectRatio: 3 / 4,
    borderRadius: Radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  tileText: { fontSize: 10, fontFamily: Fonts.bold, color: Colors.muted },
  tileCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
});
