import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Icon, type IconName } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';



type RowProps = {
  icon: IconName;
  label: string;
  /** Valeur grise à droite (ex. « 2 appareils ») */
  value?: string;
  last?: boolean;
  danger?: boolean;
} & ({ href: Href; onPress?: never } | { onPress: () => void; href?: never });

/** Ligne d'un groupe arrondi : icône, libellé, valeur et chevron. */
export function SettingsRow({ href, onPress, icon, label, value, last, danger }: RowProps) {
  // Pas de <Link asChild> : il ignore les styles « pressed » sur la version web
  const row = (
    <Pressable
      accessibilityRole="button"
      onPress={href ? () => router.push(href) : onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
    >
      <Icon name={icon} size={22} color={danger ? Colors.error : Colors.text} />
      <View style={[styles.rowBody, !last && styles.rowBorder]}>
        <Text style={[styles.rowLabel, danger && { color: Colors.error }]}>{label}</Text>
        {value ? <Text style={styles.rowValue}>{value}</Text> : null}
        {!danger && <Icon name="chevron-forward" size={18} color={Colors.faint} />}
      </View>
    </Pressable>
  );
  return row;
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

const styles = themedStyles(() => ({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingLeft: 18 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 16, paddingRight: 16 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
  rowLabel: { flex: 1, fontSize: 17, fontFamily: Fonts.regular, color: Colors.text },
  rowValue: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.faint },
  page: { padding: 20, gap: 20, paddingBottom: 40 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  paragraph: { fontSize: 15, fontFamily: Fonts.regular, lineHeight: 22, color: Colors.muted },
  bullet: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
}));
