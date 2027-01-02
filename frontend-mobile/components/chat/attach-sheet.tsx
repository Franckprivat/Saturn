import { useCallback, useEffect, useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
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
import { Image } from 'expo-image';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Icon, type IconName } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';

export type AttachChoice = 'gallery' | 'camera' | 'document' | 'poll' | 'whisper';
export type RecentPhoto = MediaLibrary.Asset;

// Fonction : les couleurs suivent le thème en cours
const baseOptions = (): { key: AttachChoice; label: string; icon: IconName; color: string }[] => [
  { key: 'gallery', label: 'Photos', icon: 'images', color: Colors.primaryText },
  { key: 'camera', label: 'Caméra', icon: 'camera', color: Colors.text },
  { key: 'document', label: 'Document', icon: 'document-text', color: Colors.secondary },
  { key: 'poll', label: 'Sondage', icon: 'stats-chart', color: Colors.text },
];
/** Groupes seulement : message visible par quelques membres choisis. */
const WHISPER_OPTION = { key: 'whisper' as const, label: 'Chuchoter', icon: 'eye-off-outline' as IconName, color: Colors.primaryText };

const COLUMNS = 4;
const RECENT_COUNT = 24;

interface Props {
  visible: boolean;
  onClose: () => void;
  onChoose: (choice: AttachChoice) => void;
  onPickRecent: (photo: RecentPhoto) => void;
  /** Ajoute « Chuchoter » (discussions de groupe). */
  whisper?: boolean;
}

type Access = 'unknown' | 'granted' | 'denied' | 'unavailable';

/**
 * Panneau « Joindre » (façon WhatsApp) : il monte du bas de l'écran, avec
 * une grille d'actions puis les photos récentes du téléphone. On le ferme en
 * touchant le fond ou en le faisant glisser vers le bas.
 */
export function AttachSheet({ visible, onClose, onChoose, onPickRecent, whisper }: Props) {
  const options = whisper ? [...baseOptions(), WHISPER_OPTION] : baseOptions();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  const [access, setAccess] = useState<Access>('unknown');
  const [photos, setPhotos] = useState<RecentPhoto[]>([]);

  const loadPhotos = useCallback(async (ask: boolean) => {
    try {
      if (Platform.OS === 'web' || !(await MediaLibrary.isAvailableAsync())) {
        setAccess('unavailable');
        return;
      }
      let perm = await MediaLibrary.getPermissionsAsync(false, ['photo']);
      if (!perm.granted && perm.canAskAgain && ask) {
        perm = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
      }
      if (!perm.granted) {
        setAccess('denied');
        return;
      }
      const page = await MediaLibrary.getAssetsAsync({
        first: RECENT_COUNT,
        mediaType: MediaLibrary.MediaType.photo,
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });
      setPhotos(page.assets);
      setAccess('granted');
    } catch {
      // Expo Go sur Android ne donne pas toujours accès à la photothèque
      setAccess('unavailable');
    }
  }, []);

  useEffect(() => {
    if (visible) {
      drag.set(0);
      progress.set(withSpring(1, { damping: 20, stiffness: 210, mass: 0.9 }));
    } else if (mounted) {
      progress.set(
        withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) }, (done) => {
          if (done) runOnJS(setMounted)(false);
        }),
      );
    }
  }, [visible, mounted, progress, drag]);

  const sheetHeight = Math.min(height * 0.62, 560);

  // Glisser vers le bas pour fermer (le panneau prend la hauteur de son contenu,
  // au plus 62 % de l'écran quand les photos récentes s'affichent)
  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((e) => {
      drag.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 900) runOnJS(onClose)();
      else drag.set(withSpring(0, { damping: 20, stiffness: 240 }));
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value * interpolate(drag.value, [0, sheetHeight], [1, 0.2], 'clamp'),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(progress.value, [0, 1], [sheetHeight + 40, 0]) + drag.value }],
  }));

  const tile = (width - 16 - (COLUMNS - 1) * 3) / COLUMNS;

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} onShow={() => loadPhotos(true)} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer">
          <Animated.View style={[styles.backdrop, backdropStyle]} />
        </Pressable>

        <Animated.View style={[styles.sheet, { maxHeight: sheetHeight + insets.bottom, paddingBottom: insets.bottom + 8 }, sheetStyle]}>
          <GestureDetector gesture={pan}>
            <View>
              <View style={styles.handleZone}>
                <View style={styles.handle} />
              </View>
              <View style={styles.grid}>
                {options.map((opt, i) => (
                  <AttachOption key={opt.key} index={i} progress={progress} label={opt.label} icon={opt.icon} color={opt.color} onPress={() => onChoose(opt.key)} />
                ))}
              </View>
            </View>
          </GestureDetector>

          {access === 'granted' && photos.length > 0 && (
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={styles.photos} showsVerticalScrollIndicator={false}>
              {photos.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => onPickRecent(p)}
                  accessibilityLabel="Envoyer cette photo"
                  style={({ pressed }) => [styles.photo, { width: tile, height: tile, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={p.id} transition={120} />
                </Pressable>
              ))}
            </ScrollView>
          )}

          {access === 'denied' && (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>Autorise l&apos;accès à tes photos pour voir les plus récentes ici.</Text>
              <Pressable onPress={() => Linking.openSettings()} style={styles.noticeButton}>
                <Text style={styles.noticeButtonText}>Ouvrir les réglages</Text>
              </Pressable>
            </View>
          )}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function AttachOption({
  index, progress, label, icon, color, onPress,
}: {
  index: number;
  progress: SharedValue<number>;
  label: string;
  icon: IconName;
  color: string;
  onPress: () => void;
}) {
  // Les boutons apparaissent l'un après l'autre pendant que le panneau monte
  const start = 0.25 + index * 0.1;
  const style = useAnimatedStyle(() => {
    const p = interpolate(progress.value, [start, start + 0.45], [0, 1], 'clamp');
    return { opacity: p, transform: [{ translateY: interpolate(p, [0, 1], [12, 0]) }, { scale: interpolate(p, [0, 1], [0.85, 1]) }] };
  });
  return (
    <Pressable onPress={onPress} style={styles.option} accessibilityRole="button" accessibilityLabel={label}>
      {({ pressed }) => (
        <Animated.View style={[styles.optionInner, style]}>
          <View style={[styles.optionTile, pressed && { backgroundColor: Colors.active }]}>
            <Icon name={icon} size={28} color={color} />
          </View>
          <Text style={styles.label} numberOfLines={1}>{label}</Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  backdrop: { flex: 1, backgroundColor: Colors.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    shadowColor: '#2B2A27',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  handleZone: { alignItems: 'center', paddingTop: 10, paddingBottom: 14 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8, paddingBottom: 18 },
  option: { width: '25%', alignItems: 'center' },
  optionInner: { alignItems: 'center', gap: 8 },
  optionTile: {
    width: 68,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.hover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 13, color: Colors.text, fontFamily: Fonts.medium },
  photo: { backgroundColor: Colors.hover, borderRadius: 4, overflow: 'hidden' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, paddingHorizontal: 8, paddingBottom: 12 },
  notice: { marginHorizontal: 16, padding: 14, borderRadius: Radius.lg, backgroundColor: Colors.bg, gap: 10, alignItems: 'flex-start' },
  noticeText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  noticeButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.primarySoft },
  noticeButtonText: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.primaryText },
}));
