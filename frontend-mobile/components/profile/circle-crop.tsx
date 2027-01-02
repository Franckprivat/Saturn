import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Fonts } from '@/constants/theme';

/** Photo prête à envoyer : recadrée en carré, affichée en rond partout dans l'appli. */
export type CroppedPhoto = { uri: string; name: string; type: string };

type Source = { uri: string; width: number; height: number };

const OUTPUT_SIZE = 512;
const MAX_ZOOM = 5;

/**
 * Choix d'une photo de profil avec un cadre rond, à la place du recadrage carré
 * du système. `pick()` ouvre la photothèque puis l'écran de recadrage, et rend
 * la photo recadrée (ou null si on annule). `element` est à placer dans l'écran.
 */
export function useCirclePhotoPicker() {
  const [source, setSource] = useState<Source | null>(null);
  const resolver = useRef<((photo: CroppedPhoto | null) => void) | null>(null);

  const finish = useCallback((photo: CroppedPhoto | null) => {
    resolver.current?.(photo);
    resolver.current = null;
    setSource(null);
  }, []);

  /** `camera` : prendre une photo ; sinon choisir dans la photothèque. */
  const pick = useCallback(async (from: 'library' | 'camera' = 'library'): Promise<CroppedPhoto | null> => {
    if (from === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) throw new Error('Autorise l’accès à l’appareil photo dans les réglages du téléphone.');
    }
    const res =
      from === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, cameraType: ImagePicker.CameraType.front })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = !res.canceled ? res.assets[0] : undefined;
    if (!asset || !asset.width || !asset.height) return null;
    return new Promise((resolve) => {
      resolver.current = resolve;
      setSource({ uri: asset.uri, width: asset.width, height: asset.height });
    });
  }, []);

  const element = source ? (
    <CircleCropModal key={source.uri} source={source} onCancel={() => finish(null)} onDone={finish} />
  ) : null;

  return { pick, element };
}

function clamp(v: number, min: number, max: number) {
  'worklet';
  return Math.min(Math.max(v, min), max);
}

function CircleCropModal({
  source,
  onCancel,
  onDone,
}: {
  source: Source;
  onCancel: () => void;
  onDone: (photo: CroppedPhoto) => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const diameter = Math.min(width - 40, height * 0.55, 420);
  // Échelle de départ : l'image couvre tout juste le cercle
  const base = diameter / Math.min(source.width, source.height);
  const imgW = source.width * base;
  const imgH = source.height * base;

  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const start = useSharedValue({ scale: 1, tx: 0, ty: 0 });

  // Garde le cercle toujours rempli par l'image
  const bound = (s: number) => {
    'worklet';
    return { x: Math.max(0, (imgW * s - diameter) / 2), y: Math.max(0, (imgH * s - diameter) / 2) };
  };

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => {
      start.set({ scale: scale.value, tx: tx.value, ty: ty.value });
    })
    .onUpdate((e) => {
      const b = bound(scale.value);
      tx.set(clamp(start.value.tx + e.translationX, -b.x, b.x));
      ty.set(clamp(start.value.ty + e.translationY, -b.y, b.y));
    });

  const pinch = Gesture.Pinch()
    .onStart(() => {
      start.set({ scale: scale.value, tx: tx.value, ty: ty.value });
    })
    .onUpdate((e) => {
      const s = clamp(start.value.scale * e.scale, 1, MAX_ZOOM);
      scale.set(s);
      const b = bound(s);
      tx.set(clamp(tx.value, -b.x, b.x));
      ty.set(clamp(ty.value, -b.y, b.y));
    });

  const gesture = Gesture.Simultaneous(pan, pinch);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  const confirm = async () => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      // Du cadre à l'écran vers les pixels de la photo d'origine
      const ratio = base * scale.value;
      const size = Math.min(diameter / ratio, source.width, source.height);
      const originX = clamp(source.width / 2 + (-diameter / 2 - tx.value) / ratio, 0, source.width - size);
      const originY = clamp(source.height / 2 + (-diameter / 2 - ty.value) / ratio, 0, source.height - size);
      const ctx = ImageManipulator.manipulate(source.uri);
      ctx.crop({ originX: Math.round(originX), originY: Math.round(originY), width: Math.floor(size), height: Math.floor(size) });
      if (size > OUTPUT_SIZE) ctx.resize({ width: OUTPUT_SIZE, height: OUTPUT_SIZE });
      const image = await ctx.renderAsync();
      const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
      onDone({ uri: out.uri, name: 'avatar.jpg', type: 'image/jpeg' });
    } catch (e) {
      setError((e as Error).message || 'Recadrage impossible.');
      setSaving(false);
    }
  };

  const cx = width / 2;
  const cy = height / 2;

  return (
    <Modal visible transparent={false} animationType="slide" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={styles.root}>
        <GestureDetector gesture={gesture}>
          <View style={StyleSheet.absoluteFill}>
            <Animated.View
              style={[
                { position: 'absolute', left: cx - imgW / 2, top: cy - imgH / 2, width: imgW, height: imgH },
                imageStyle,
              ]}
            >
              <Image source={{ uri: source.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            </Animated.View>
            {/* Voile sombre percé d'un rond : c'est ce rond qui sera la photo */}
            <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <Mask id="hole">
                  <Rect x={0} y={0} width={width} height={height} fill="#fff" />
                  <Circle cx={cx} cy={cy} r={diameter / 2} fill="#000" />
                </Mask>
              </Defs>
              <Rect x={0} y={0} width={width} height={height} fill="rgba(0,0,0,0.62)" mask="url(#hole)" />
              <Circle cx={cx} cy={cy} r={diameter / 2} stroke="rgba(255,255,255,0.9)" strokeWidth={1.5} fill="none" />
            </Svg>
          </View>
        </GestureDetector>

        <View style={[styles.top, { paddingTop: insets.top + 16 }]} pointerEvents="none">
          <Text style={styles.title}>Ajuste ta photo</Text>
          <Text style={styles.hint}>Déplace et pince pour zoomer</Text>
        </View>

        <View style={[styles.bottom, { paddingBottom: insets.bottom + 20 }]}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Pressable onPress={onCancel} hitSlop={12} disabled={saving} accessibilityRole="button">
              <Text style={styles.action}>Annuler</Text>
            </Pressable>
            <Pressable onPress={confirm} hitSlop={12} disabled={saving} accessibilityRole="button">
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={[styles.action, styles.actionMain]}>Choisir</Text>}
            </Pressable>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', gap: 4 },
  title: { color: '#fff', fontSize: 18, fontFamily: Fonts.semibold },
  hint: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontFamily: Fonts.regular },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 28, gap: 12 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  action: { color: '#fff', fontSize: 17, fontFamily: Fonts.medium },
  actionMain: { fontFamily: Fonts.bold },
  error: { color: '#FCA5A5', textAlign: 'center', fontSize: 14, fontFamily: Fonts.regular },
});
