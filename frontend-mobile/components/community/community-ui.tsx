import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';


/** Feuille qui monte du bas de l'écran (titre, contenu libre). */
export function Sheet({
  visible,
  title,
  subtitle,
  onClose,
  onShow,
  children,
}: {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  /** Appelé à chaque ouverture (remise à zéro d'un formulaire, chargement…). */
  onShow?: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={onShow}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer">
          <Pressable style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]} onPress={() => {}}>
            <View style={styles.grabber} />
            {(title || subtitle) && (
              <View style={{ gap: 2 }}>
                {!!title && <Text style={styles.title}>{title}</Text>}
                {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
              </View>
            )}
            {children}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export type SheetAction = {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
  /** Coche à droite (ex. rôle actuel). */
  checked?: boolean;
};

/** Liste d'actions dans un bloc arrondi, à mettre dans une <Sheet>. */
export function ActionList({ actions }: { actions: SheetAction[] }) {
  return (
    <View style={styles.card}>
      {actions.map((a, i) => (
        <Pressable
          key={a.label}
          accessibilityRole="button"
          onPress={a.onPress}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
        >
          <Icon name={a.icon} size={22} color={a.danger ? Colors.error : Colors.text} />
          <View style={[styles.rowBody, i < actions.length - 1 && styles.rowBorder]}>
            <Text style={[styles.rowLabel, a.danger && { color: Colors.error }]}>{a.label}</Text>
            {a.checked && <Icon name="checkmark" size={20} color={Colors.primaryText} />}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Titre discret au-dessus d'un bloc. */
export function GroupTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.groupTitleRow}>
      <Text style={styles.groupTitle}>{children}</Text>
      {right}
    </View>
  );
}

/** Bouton pilule (comme « Modifier » / « Partager » sur le profil). */
export function PillAction({ icon, label, onPress, primary }: { icon: IconName; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.pill, primary && styles.pillPrimary, pressed && { opacity: 0.7 }]}
    >
      <Icon name={icon} size={18} color={primary ? Colors.white : Colors.text} />
      <Text style={[styles.pillText, primary && { color: Colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export const communityStyles = themedStyles(() => ({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingRight: 14 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
}));

const styles = themedStyles(() => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 14,
    maxHeight: '88%',
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border2, marginBottom: 4 },
  title: { fontSize: 19, fontFamily: Fonts.bold, color: Colors.text },
  subtitle: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  card: communityStyles.card,
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingLeft: 18 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 15, paddingRight: 16 },
  rowBorder: communityStyles.rowBorder,
  rowLabel: { flex: 1, fontSize: 17, fontFamily: Fonts.regular, color: Colors.text },
  groupTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  groupTitle: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.faint, letterSpacing: 0.4, textTransform: 'uppercase' },
  pill: {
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
  pillPrimary: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pillText: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.text },
}));
