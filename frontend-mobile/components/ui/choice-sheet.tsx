import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';

export interface Choice {
  key: string;
  label: string;
  icon?: IconName;
  /** Coche à droite (option en cours) */
  selected?: boolean;
  danger?: boolean;
}

/**
 * Liste de choix qui monte du bas de l'écran (Alert n'accepte que trois
 * boutons sur Android) : sourdine, messages éphémères, options d'une discussion…
 */
export function ChoiceSheet({ visible, title, subtitle, choices, onChoose, onClose }: {
  visible: boolean;
  title: string;
  subtitle?: string;
  choices: Choice[];
  onChoose: (key: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]} onPress={() => {}}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{title}</Text>
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          {choices.map((c) => (
            <Pressable
              key={c.key}
              onPress={() => {
                onClose();
                onChoose(c.key);
              }}
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: Colors.hover }]}
              accessibilityRole="button"
              accessibilityState={{ selected: !!c.selected }}
            >
              {c.icon && <Icon name={c.icon} size={22} color={c.danger ? Colors.error : Colors.text} />}
              <Text style={[styles.itemText, c.danger && { color: Colors.error }]}>{c.label}</Text>
              {c.selected && <Icon name="checkmark" size={20} color={Colors.primaryText} />}
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = themedStyles(() => ({
  scrim: { flex: 1, backgroundColor: Colors.scrim, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border2, marginBottom: 12 },
  title: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text, paddingHorizontal: 8 },
  subtitle: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted, paddingHorizontal: 8, marginTop: 4, marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 8, borderRadius: Radius.md },
  itemText: { flex: 1, fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
}));
