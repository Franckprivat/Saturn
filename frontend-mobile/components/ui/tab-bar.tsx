import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { Colors, Fonts, themedStyles } from '@/constants/theme';

/** Largeur relative de chaque onglet, selon la longueur de son libellé. */
const WEIGHTS: Record<string, number> = { index: 1.2, friends: 1, communities: 1.3, calls: 1, profile: 1 };

/** Pastille de l'onglet actif, posée derrière l'icône. */
const PILL_W = 62;
const PILL_H = 38;
const ICON_TOP = 11;
/** Taille des icônes de la barre. */
const ICON = 28;

/**
 * Barre d'onglets flottante. L'icône de l'onglet actif est posée sur une
 * pastille de taille fixe, centrée dans l'onglet : elle ne touche jamais les
 * bords de la barre, n'est jamais coupée, et glisse d'un onglet à l'autre en
 * un mouvement court et doux.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const reduceMotion = useReducedMotion();
  const focusedKey = state.routes[state.index].key;
  const target = layouts[focusedKey];

  const pillStyle = useAnimatedStyle(() => {
    if (!target) return { opacity: 0 };
    const cfg = { duration: reduceMotion ? 0 : 240, easing: Easing.out(Easing.cubic) };
    return {
      opacity: withTiming(1, { duration: reduceMotion ? 0 : 160 }),
      transform: [{ translateX: withTiming(target.x + target.width / 2 - PILL_W / 2, cfg) }],
    };
  }, [target, reduceMotion]);

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar} role="tablist">
        <Animated.View pointerEvents="none" style={[styles.pill, pillStyle]} />
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = index === state.index;
          const color = focused ? Colors.primary : Colors.faint;
          const label = typeof options.title === 'string' ? options.title : route.name;
          const badge = options.tabBarBadge;
          // Rendu comme composant (et non appelé) : l'icône Profil utilise des hooks
          const TabIcon = options.tabBarIcon as ((p: { focused: boolean; color: string; size: number }) => React.ReactNode) | undefined;

          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const onLayout = (e: LayoutChangeEvent) => {
            const { x, width } = e.nativeEvent.layout;
            setLayouts((prev) =>
              prev[route.key]?.x === x && prev[route.key]?.width === width ? prev : { ...prev, [route.key]: { x, width } },
            );
          };

          return (
            <Pressable
              key={route.key}
              onLayout={onLayout}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              onPressIn={() => {
                if (process.env.EXPO_OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              style={({ pressed }) => [styles.item, { flex: WEIGHTS[route.name] ?? 1 }, pressed && !focused && { opacity: 0.6 }]}
              role="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
            >
              <View style={styles.icon}>
                {TabIcon && <TabIcon focused={focused} color={color} size={ICON} />}
                {badge != null && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.label, { color }, focused && styles.labelActive]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { backgroundColor: Colors.bg, paddingHorizontal: 14, paddingTop: 6 },
  bar: {
    flexDirection: 'row',
    height: 72,
    paddingHorizontal: 4,
    backgroundColor: Colors.surface,
    borderRadius: 36,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    shadowColor: '#3C3428',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  pill: {
    position: 'absolute',
    left: 0,
    top: ICON_TOP + ICON / 2 - PILL_H / 2,
    width: PILL_W,
    height: PILL_H,
    borderRadius: PILL_H / 2,
    backgroundColor: Colors.primarySoft,
  },
  item: { alignItems: 'center', paddingTop: ICON_TOP, gap: 5, paddingHorizontal: 2 },
  icon: { height: ICON, minWidth: ICON, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, lineHeight: 14, fontFamily: Fonts.semibold },
  labelActive: { fontFamily: Fonts.bold },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 10, fontFamily: Fonts.bold },
}));
