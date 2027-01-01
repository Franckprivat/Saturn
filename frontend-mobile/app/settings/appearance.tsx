import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Icon } from '@/components/icon';
import { Loading } from '@/components/ui';
import {
  ACCENTS,
  Colors,
  Fonts,
  Radius,
  THEMES,
  getThemeVersion,
  setThemePrefs,
  subscribeTheme,
  themePrefs,
  themedStyles,
  type AccentName,
  type ThemeChoice,
} from '@/constants/theme';
import { api, uploadFile } from '@/lib/api';
import { WALLPAPER_PRESETS, customWallpaperUri, findPreset, wallpaperLabel } from '@/lib/conv-theme';
import { WallpaperAdjuster } from '@/components/wallpaper-adjuster';
import type { Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

const THEME_CHOICES: { id: ThemeChoice; label: string; hint?: string }[] = [
  { id: 'system', label: 'Automatique', hint: 'Suit le réglage clair ou sombre du téléphone' },
  ...(Object.keys(THEMES) as (keyof typeof THEMES)[]).map((id) => ({ id, label: THEMES[id].label })),
];

/** Petit aperçu du thème : fond, une bulle reçue et une bulle envoyée. */
function ThemePreview({ id }: { id: ThemeChoice }) {
  const accent = ACCENTS[themePrefs.accent].primary;
  if (id === 'system') {
    return (
      <View style={[styles.preview, { flexDirection: 'row', padding: 0 }]}>
        <View style={{ flex: 1, backgroundColor: THEMES.amber.bg }} />
        <View style={{ flex: 1, backgroundColor: THEMES.dark.bg }} />
      </View>
    );
  }
  const t = THEMES[id];
  return (
    <View style={[styles.preview, { backgroundColor: t.bg, borderColor: t.border2 }]}>
      <View style={[styles.previewBubble, { backgroundColor: t.isDark ? t.surface : '#FFFFFF', alignSelf: 'flex-start' }]} />
      <View style={[styles.previewBubble, { backgroundColor: accent, alignSelf: 'flex-end' }]} />
    </View>
  );
}

/**
 * Apparence, comme sur le site : thème (dont les thèmes sombres) et couleur
 * d'accent, enregistrés sur le téléphone ; fond par défaut de toutes les
 * discussions, enregistré sur le compte. Une discussion peut toujours avoir
 * son propre fond (Infos du contact → Modifier).
 */
export default function AppearanceScreen() {
  const profile = useSessionStore((s) => s.profile);
  const setProfile = useSessionStore((s) => s.setProfile);
  const [busy, setBusy] = useState<string | null>(null);
  // Cadrage / transparence de l'image perso : aperçu immédiat, enregistré quand on arrête de régler
  const [pending, setPending] = useState<{ base: string | null; value: string } | null>(null);
  const [gesturing, setGesturing] = useState(false);
  const saved = profile?.chatWallpaper ?? null;
  // Un réglage en attente ne vaut que pour le fond sur lequel il a été fait
  const draft = pending && pending.base === saved ? pending.value : null;
  const setDraft = (value: string) => setPending({ base: saved, value });
  useEffect(() => {
    if (draft === null || draft === saved || gesturing) return;
    const t = setTimeout(() => {
      api<Profile>('/users/me', { method: 'PATCH', body: { chatWallpaper: draft } })
        .then(() => {
          const p = useSessionStore.getState().profile;
          if (p) setProfile({ ...p, chatWallpaper: draft });
        })
        .catch((e) => Alert.alert('Fond non enregistré', (e as Error).message));
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, gesturing]);
  // Redessine l'écran quand le thème change
  useSyncExternalStore(subscribeTheme, getThemeVersion, getThemeVersion);
  const { theme, accent } = themePrefs;

  if (!profile) return <Loading />;
  const value = profile.chatWallpaper ?? null;
  const customImage = customWallpaperUri(value);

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
    <ScrollView contentContainerStyle={styles.container} scrollEnabled={!gesturing}>
      <Stack.Screen options={{ title: 'Apparence' }} />

      <Text style={styles.sectionTitle}>Thème</Text>
      <View style={styles.listCard}>
        {THEME_CHOICES.map((c, i) => {
          const active = theme === c.id;
          return (
            <Pressable
              key={c.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => setThemePrefs({ theme: c.id })}
              style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { backgroundColor: Colors.hover }]}
            >
              <ThemePreview id={c.id} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{c.label}</Text>
                {c.hint ? <Text style={styles.rowHint}>{c.hint}</Text> : null}
              </View>
              {active && <Icon name="checkmark" size={20} color={Colors.primary} strokeWidth={2.5} />}
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>Couleur d&apos;accent</Text>
      <View style={[styles.listCard, styles.swatches]}>
        {(Object.keys(ACCENTS) as AccentName[]).map((id) => {
          const active = accent === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={ACCENTS[id].label}
              accessibilityState={{ checked: active }}
              onPress={() => setThemePrefs({ accent: id })}
              style={styles.swatchCell}
            >
              <View style={[styles.swatchRing, active && { borderColor: ACCENTS[id].primary }]}>
                <View style={[styles.swatch, { backgroundColor: ACCENTS[id].primary }]}>
                  {active && <Icon name="checkmark" size={16} color="#FFFFFF" strokeWidth={3} />}
                </View>
              </View>
              <Text style={[styles.swatchLabel, active && { color: Colors.text }]}>{ACCENTS[id].label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.note}>
        La couleur choisie pour une discussion (dans sa fiche) reste prioritaire dans cette discussion.
      </Text>

      <View style={[styles.card, { marginTop: 10 }]}>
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
              style={Colors.isDark ? { backgroundColor: Colors.bg, backgroundImage: p.dark } : { backgroundColor: p.color, backgroundImage: p.image }}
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
        {customImage && value && (
          <WallpaperAdjuster value={draft ?? value} onChange={setDraft} onGesture={setGesturing} />
        )}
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

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 10, paddingBottom: 40 },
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
  sectionTitle: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 10, marginLeft: 6 },
  listCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 16 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border2 },
  rowLabel: { fontSize: 17, fontFamily: Fonts.regular, color: Colors.text },
  rowHint: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, marginTop: 2 },
  preview: {
    width: 52,
    height: 40,
    borderRadius: 10,
    padding: 6,
    gap: 4,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  previewBubble: { width: 24, height: 10, borderRadius: 5 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 12, paddingHorizontal: 8 },
  swatchCell: { width: '25%', alignItems: 'center', gap: 6, paddingVertical: 8 },
  swatchRing: { padding: 3, borderRadius: 999, borderWidth: 2, borderColor: 'transparent' },
  swatch: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  swatchLabel: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted },
  note: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, marginHorizontal: 6, lineHeight: 18 },
}));
