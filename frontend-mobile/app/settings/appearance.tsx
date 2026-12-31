import { useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { Icon } from '@/components/icon';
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

/** Paramètres › Apparence : thème (dont les thèmes sombres) et couleur d'accent, comme sur le site. */
export default function AppearanceScreen() {
  // Redessine l'écran quand le choix change
  useSyncExternalStore(subscribeTheme, getThemeVersion, getThemeVersion);
  const { theme, accent } = themePrefs;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Apparence' }} />

      <Text style={styles.title}>Thème</Text>
      <View style={styles.card}>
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

      <Text style={styles.title}>Couleur d&apos;accent</Text>
      <View style={[styles.card, styles.swatches]}>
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
    </ScrollView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 10, marginLeft: 6 },
  card: {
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
