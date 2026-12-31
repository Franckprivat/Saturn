import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Radius } from '@/constants/theme';

export type AttachChoice = 'document' | 'camera' | 'gallery';

const OPTIONS: { key: AttachChoice; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { key: 'document', label: 'Document', icon: 'document-text', color: Colors.text },
  { key: 'camera', label: 'Appareil photo', icon: 'camera', color: Colors.secondary },
  { key: 'gallery', label: 'Galerie', icon: 'images', color: Colors.primary },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onChoose: (choice: AttachChoice) => void;
}

/**
 * Menu « Joindre » (façon WhatsApp) : une carte monte depuis la zone de
 * saisie, puis les trois pastilles apparaissent l'une après l'autre.
 */
export function AttachSheet({ visible, onClose, onChoose }: Props) {
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);
  // Garde la fenêtre affichée le temps de l'animation de fermeture
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      progress.value = withSpring(1, { damping: 18, stiffness: 220, mass: 0.8 });
    } else if (mounted) {
      progress.value = withTiming(0, { duration: 160, easing: Easing.in(Easing.quad) }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
    }
  }, [visible, mounted, progress]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 1], [0, 1]) }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6], [0, 1], 'clamp'),
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [40, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.94, 1]) },
    ],
  }));

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer">
        <Animated.View style={[styles.backdrop, backdropStyle]} />
      </Pressable>
      <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) + 62 }]} pointerEvents="box-none">
        <Animated.View style={[styles.card, cardStyle]}>
          {OPTIONS.map((opt, i) => (
            <AttachOption
              key={opt.key}
              index={i}
              progress={progress}
              label={opt.label}
              icon={opt.icon}
              color={opt.color}
              onPress={() => onChoose(opt.key)}
            />
          ))}
        </Animated.View>
      </View>
    </Modal>
  );
}

function AttachOption({
  index, progress, label, icon, color, onPress,
}: {
  index: number;
  progress: SharedValue<number>;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
}) {
  // Chaque pastille démarre un peu après la précédente
  const start = 0.15 + index * 0.12;
  const style = useAnimatedStyle(() => {
    const p = interpolate(progress.value, [start, start + 0.5], [0, 1], 'clamp');
    return { opacity: p, transform: [{ scale: interpolate(p, [0, 1], [0.4, 1]) }] };
  });
  return (
    <Pressable onPress={onPress} style={styles.option} accessibilityRole="button" accessibilityLabel={label}>
      {({ pressed }) => (
        <Animated.View style={[styles.optionInner, style]}>
          <View style={[styles.bubble, { backgroundColor: color, opacity: pressed ? 0.8 : 1 }]}>
            <Ionicons name={icon} size={26} color="#fff" />
          </View>
          <Text style={styles.label} numberOfLines={1}>{label}</Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(43, 42, 39, 0.28)' },
  wrap: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 10 },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    paddingVertical: 20,
    paddingHorizontal: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    shadowColor: '#2B2A27',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  option: { flex: 1, alignItems: 'center' },
  optionInner: { alignItems: 'center', gap: 8 },
  bubble: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, color: Colors.text, fontWeight: '500' },
});
