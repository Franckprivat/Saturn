import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';

/** Briques des fiches contact et groupe (cartes arrondies, lignes, raccourcis). */

export type { IconName };

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function ActionButton({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, pressed && { backgroundColor: Colors.hover }]}
    >
      <Icon name={icon} size={24} color={color} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

export function Row({
  icon,
  label,
  value,
  swatch,
  onPress,
  trailing,
  last,
}: {
  icon: IconName;
  label: string;
  value?: string;
  /** Pastille de couleur à côté de la valeur */
  swatch?: string;
  onPress: () => void;
  /** Élément à droite à la place du chevron (interrupteur…) */
  trailing?: ReactNode;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
    >
      <Icon name={icon} size={22} color={Colors.text} />
      <View style={[styles.rowBody, !last && styles.rowBorder]}>
        <Text style={styles.rowLabel}>{label}</Text>
        {swatch && <View style={[styles.swatch, { backgroundImage: swatch }]} />}
        {value ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
        {trailing ?? <Icon name="chevron-forward" size={18} color={Colors.faint} />}
      </View>
    </Pressable>
  );
}

export function GroupRow({
  leading,
  title,
  subtitle,
  onPress,
  chevron,
  trailing,
  disabled,
  last,
}: {
  leading: ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  chevron?: boolean;
  /** Élément à droite (badge « Admin »…) */
  trailing?: ReactNode;
  disabled?: boolean;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={disabled ? undefined : 'button'}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
    >
      {leading}
      <View style={[styles.rowBody, { paddingVertical: 12 }, !last && styles.rowBorder]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowLabel} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={styles.rowSub} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        {trailing}
        {chevron && <Icon name="chevron-forward" size={18} color={Colors.faint} />}
      </View>
    </Pressable>
  );
}

export function TextRow({
  label,
  danger,
  accent,
  onPress,
  disabled,
  last,
}: {
  label: string;
  danger?: boolean;
  /** Action mise en avant, dans la couleur de Saturn */
  accent?: boolean;
  onPress: () => void;
  disabled?: boolean;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.textRow, pressed && { backgroundColor: Colors.hover }, disabled && { opacity: 0.5 }]}
    >
      <View style={[styles.textRowBody, !last && styles.rowBorder]}>
        <Text style={[styles.rowLabel, accent && { color: Colors.primaryText }, danger && { color: Colors.error }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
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
  action: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  actionLabel: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 15, paddingRight: 14 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
  rowLabel: { flex: 1, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
  rowSub: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted, marginTop: 2 },
  rowValue: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.faint, maxWidth: 140 },
  swatch: { width: 16, height: 16, borderRadius: 8 },
  textRow: { paddingLeft: 16 },
  textRowBody: { paddingVertical: 15, paddingRight: 16 },
}));
