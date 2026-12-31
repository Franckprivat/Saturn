import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Radius } from '@/constants/theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** Ligne de la carte « Paramètres » du profil, qui ouvre une page. */
export function SettingsRow({ href, icon, label, last }: { href: Href; icon: IconName; label: string; last?: boolean }) {
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && { backgroundColor: Colors.hover }]}
      >
        <Ionicons name={icon} size={20} color={Colors.muted} />
        <Text style={styles.rowLabel}>{label}</Text>
        <Ionicons name="chevron-forward" size={16} color={Colors.faint} />
      </Pressable>
    </Link>
  );
}

export function SettingsCard({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

/** Page de texte (confidentialité, FAQ…). */
export function SettingsPage({ children }: { children: ReactNode }) {
  return <ScrollView contentContainerStyle={styles.page}>{children}</ScrollView>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <Text style={styles.paragraph}>{children}</Text>;
}

export function Bullet({ children }: { children: ReactNode }) {
  return (
    <View style={styles.bullet}>
      <Text style={styles.paragraph}>•</Text>
      <Text style={[styles.paragraph, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
  rowLabel: { flex: 1, fontSize: 16, color: Colors.text },
  page: { padding: 20, gap: 20, paddingBottom: 40 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.text },
  paragraph: { fontSize: 15, lineHeight: 22, color: Colors.muted },
  bullet: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
});
