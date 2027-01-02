import { useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { Icon } from '@/components/ui/icon';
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
import { Wallpaper, colorLabel, makeConvTheme, themeLabel } from '@/lib/conv-theme';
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
 * d'accent, enregistrés sur le téléphone ; thème par défaut de toutes les
 * discussions (fond + couleur des messages), enregistré sur le compte. Une
 * discussion peut toujours avoir son propre thème (dans sa fiche).
 */
export default function AppearanceScreen() {
  const profile = useSessionStore((s) => s.profile);
  // Redessine l'écran quand le thème change
  useSyncExternalStore(subscribeTheme, getThemeVersion, getThemeVersion);
  const { theme, accent } = themePrefs;

  if (!profile) return <Loading />;
  const wallpaper = profile.chatWallpaper ?? null;
  const bubble = profile.chatBubble ?? null;
  const chatTheme = makeConvTheme(bubble);

  return (
    <ScrollView contentContainerStyle={styles.container}>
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
              {active && <Icon name="checkmark" size={20} color={Colors.primaryText} strokeWidth={2.5} />}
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

      <Text style={[styles.sectionTitle, { marginTop: 10 }]}>Discussions</Text>
      <Pressable
        onPress={() => router.push('/chat-theme')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.listCard, styles.row, pressed && { backgroundColor: Colors.hover }]}
      >
        <View style={styles.themeThumb}>
          <Wallpaper value={wallpaper} />
          <View style={[styles.themeThumbBubble, { alignSelf: 'flex-start', width: '62%', backgroundColor: Colors.bubbleOther }]} />
          <View style={[styles.themeThumbBubble, { alignSelf: 'flex-end', width: '50%', backgroundColor: chatTheme.accent, backgroundImage: chatTheme.bubbleImage }]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowLabel}>Thème par défaut des discussions</Text>
          <Text style={styles.rowHint}>
            {themeLabel(wallpaper, bubble)} · messages {colorLabel(bubble)}
          </Text>
        </View>
        <Icon name="chevron-forward" size={18} color={Colors.faint} />
      </Pressable>
      <Text style={styles.note}>
        S’applique à toutes tes discussions, ici et sur le site. Une discussion peut avoir son propre thème (dans sa fiche).
      </Text>
    </ScrollView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 10, paddingBottom: 40 },
  themeThumb: {
    width: 40,
    height: 54,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: Colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    justifyContent: 'center',
    paddingHorizontal: 5,
    gap: 5,
  },
  themeThumbBubble: { height: 8, borderRadius: 4 },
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
