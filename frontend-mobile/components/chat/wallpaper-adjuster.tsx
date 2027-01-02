import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Colors, Fonts, Radius } from '@/constants/theme';
import {
  WALLPAPER_OPACITY_DEFAULT,
  WALLPAPER_OPACITY_MIN,
  Wallpaper,
  formatCustomWallpaper,
  parseCustomWallpaper,
  type CustomWallpaper,
} from '@/lib/conv-theme';

/**
 * Réglages d'une image de fond perso (façon WhatsApp) : cadrage (faire glisser
 * l'image, la recentrer, ou l'afficher entière et centrée) et transparence
 * (bien visible ↔ plus transparente pour laisser ressortir les messages).
 * Mêmes réglages et même format que sur le site.
 */
export function WallpaperAdjuster({
  value,
  onChange,
  accent = Colors.primary,
  onGesture,
}: {
  value: string;
  onChange: (value: string) => void;
  accent?: string;
  /** Début / fin d'un geste : l'écran peut bloquer son défilement pendant ce temps. */
  onGesture?: (active: boolean) => void;
}) {
  const wp = parseCustomWallpaper(value);
  const opacity = wp?.opacity ?? WALLPAPER_OPACITY_DEFAULT;

  const set = (patch: Partial<CustomWallpaper>) => {
    if (wp) onChange(formatCustomWallpaper({ ...wp, opacity, ...patch }));
  };

  // ── Cadrage : glisser l'image dans l'aperçu ──
  const frame = useRef({ w: 1, h: 1 });
  const dragStart = useRef({ px: 0, py: 0, x: 50, y: 50 });
  const [dragging, setDragging] = useState(false);
  const endDrag = () => { setDragging(false); onGesture?.(false); };
  const dragHandlers = {
    onStartShouldSetResponder: () => wp?.fit === 'cover',
    onMoveShouldSetResponder: () => wp?.fit === 'cover',
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      dragStart.current = { px: e.nativeEvent.pageX, py: e.nativeEvent.pageY, x: wp?.x ?? 50, y: wp?.y ?? 50 };
      setDragging(true);
      onGesture?.(true);
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const d = dragStart.current;
      // Glisser vers la droite montre la partie gauche de l'image
      const x = Math.min(100, Math.max(0, d.x - ((e.nativeEvent.pageX - d.px) / frame.current.w) * 100));
      const y = Math.min(100, Math.max(0, d.y - ((e.nativeEvent.pageY - d.py) / frame.current.h) * 100));
      if (wp && (Math.round(x) !== wp.x || Math.round(y) !== wp.y)) set({ x, y });
    },
    onResponderRelease: endDrag,
    onResponderTerminate: endDrag,
  };

  // ── Transparence : curseur ──
  const track = useRef(1);
  const slideStart = useRef({ px: 0, left: 0 });
  const toOpacity = (px: number) => {
    const r = Math.min(1, Math.max(0, px / track.current));
    return Math.round((WALLPAPER_OPACITY_MIN + r * (100 - WALLPAPER_OPACITY_MIN)) / 5) * 5;
  };
  const setOpacity = (o: number) => { if (o !== opacity) set({ opacity: o }); };
  const slideHandlers = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      onGesture?.(true);
      slideStart.current = { px: e.nativeEvent.pageX, left: e.nativeEvent.locationX };
      setOpacity(toOpacity(e.nativeEvent.locationX));
    },
    onResponderMove: (e: GestureResponderEvent) => {
      setOpacity(toOpacity(slideStart.current.left + e.nativeEvent.pageX - slideStart.current.px));
    },
    onResponderRelease: () => onGesture?.(false),
    onResponderTerminate: () => onGesture?.(false),
  };

  if (!wp) return null;
  const centered = wp.fit === 'contain' || (wp.x === 50 && wp.y === 50);
  const ratio = (opacity - WALLPAPER_OPACITY_MIN) / (100 - WALLPAPER_OPACITY_MIN);

  return (
    <View style={[styles.box, { backgroundColor: Colors.hover, borderColor: Colors.border2 }]}>
      <View
        style={[styles.frame, { borderColor: Colors.border2 }]}
        onLayout={(e) => { frame.current = { w: e.nativeEvent.layout.width || 1, h: e.nativeEvent.layout.height || 1 }; }}
        accessibilityLabel="Aperçu du fond : fais glisser pour cadrer l'image"
        {...dragHandlers}
      >
        <Wallpaper value={value} />
        {wp.fit === 'cover' && !dragging && (
          <View style={styles.hintPill} pointerEvents="none">
            <Text style={styles.hintText}>Fais glisser pour cadrer</Text>
          </View>
        )}
      </View>

      <View style={styles.row}>
        <View style={[styles.segment, { backgroundColor: Colors.surface, borderColor: Colors.border2 }]}>
          {(['cover', 'contain'] as const).map((fit) => {
            const active = wp.fit === fit;
            return (
              <Pressable
                key={fit}
                onPress={() => set({ fit })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.segBtn, active && { backgroundColor: accent }]}
              >
                <Text style={[styles.segText, { color: active ? '#fff' : Colors.text }]}>
                  {fit === 'cover' ? 'Remplir' : 'Image entière'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={() => set({ x: 50, y: 50 })}
          disabled={centered}
          accessibilityRole="button"
          style={[styles.center, { backgroundColor: Colors.surface, borderColor: Colors.border2, opacity: centered ? 0.4 : 1 }]}
        >
          <Text style={[styles.segText, { color: Colors.text }]}>Centrer</Text>
        </Pressable>
      </View>

      <View style={{ gap: 6 }}>
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: Colors.text }]}>Visibilité de l’image</Text>
          <Text style={[styles.small, { color: Colors.muted }]}>{opacity} %</Text>
        </View>
        <View
          style={styles.sliderHit}
          onLayout={(e) => { track.current = e.nativeEvent.layout.width || 1; }}
          accessibilityRole="adjustable"
          accessibilityLabel="Visibilité de l'image"
          accessibilityValue={{ min: WALLPAPER_OPACITY_MIN, max: 100, now: opacity }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const step = e.nativeEvent.actionName === 'increment' ? 5 : -5;
            set({ opacity: Math.min(100, Math.max(WALLPAPER_OPACITY_MIN, opacity + step)) });
          }}
          {...slideHandlers}
        >
          <View style={[styles.track, { backgroundColor: Colors.border2 }]} pointerEvents="none">
            <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: accent }]} />
          </View>
          <View
            pointerEvents="none"
            style={[styles.thumb, { left: `${ratio * 100}%`, borderColor: accent, backgroundColor: Colors.surface }]}
          />
        </View>
        <View style={styles.labelRow}>
          <Text style={[styles.small, { color: Colors.muted }]}>Transparente</Text>
          <Text style={[styles.small, { color: Colors.muted }]}>Bien visible</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12, padding: 12, borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth },
  frame: { height: 170, borderRadius: Radius.md, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  hintPill: {
    position: 'absolute', top: 8, alignSelf: 'center',
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radius.full, backgroundColor: 'rgba(0,0,0,0.45)',
  },
  hintText: { color: '#fff', fontSize: 11, fontFamily: Fonts.semibold },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  segment: { flex: 1, flexDirection: 'row', padding: 2, borderRadius: Radius.sm, borderWidth: StyleSheet.hairlineWidth },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  segText: { fontSize: 12, fontFamily: Fonts.bold },
  center: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radius.sm, borderWidth: StyleSheet.hairlineWidth },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontSize: 13, fontFamily: Fonts.semibold },
  small: { fontSize: 11, fontFamily: Fonts.regular },
  sliderHit: { height: 32, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4 },
  thumb: { position: 'absolute', width: 22, height: 22, marginLeft: -11, borderRadius: 11, borderWidth: 2.5 },
});
