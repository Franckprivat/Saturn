import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useReducedMotion,
  useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Colors } from '@/constants/theme';

export type ReceiptStatus = 'sent' | 'delivered' | 'read';

const LABEL: Record<ReceiptStatus, string> = { sent: 'Envoyé', delivered: 'Distribué', read: 'Lu' };

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Longueur approximative du tracé de la coche (sert à la « dessiner »)
const CHECK_LEN = 12;

/**
 * Accusé de lecture à une seule coche, comme sur le site :
 *  - envoyé    : coche fine ;
 *  - distribué : coche dans un cercle ;
 *  - lu        : pastille pleine, la coche se dessine dedans.
 * Il est posé dans ta bulle (couleur d'accent), donc les couleurs sont inversées
 * par rapport au site : pastille blanche, coche couleur de la bulle.
 * L'animation ne joue que si l'état change pendant que la discussion est ouverte.
 */
export function ReadReceipt({ status, size = 15 }: { status: ReceiptStatus; size?: number }) {
  const reduceMotion = useReducedMotion();
  const initial = useRef(status);
  const pop = useSharedValue(1);
  const draw = useSharedValue(1);

  useEffect(() => {
    if (status === initial.current || reduceMotion) return;
    initial.current = status;
    pop.value = 0.4;
    pop.value = withSpring(1, { damping: 16, stiffness: 240, reduceMotion: ReduceMotion.System });
    if (status === 'read') {
      draw.value = 0;
      draw.value = withDelay(160, withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }));
    }
  }, [status, reduceMotion, pop, draw]);

  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }], opacity: Math.min(1, pop.value * 1.6) }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LEN * (1 - draw.value) }));

  const read = status === 'read';
  const muted = 'rgba(255,255,255,0.75)';

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={LABEL[status]} style={{ width: size, height: size }}>
      <Animated.View style={status === 'sent' ? undefined : popStyle}>
        <Svg width={size} height={size} viewBox="0 0 16 16">
          {status !== 'sent' && (
            <Circle cx={8} cy={8} r={7} fill={read ? '#fff' : 'none'} stroke={read ? 'none' : muted} strokeWidth={1.4} />
          )}
          {status === 'sent' ? (
            <Path d="M3 8.5 6.5 12 13 4.5" stroke={muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ) : (
            <AnimatedPath
              d="M4.8 8.3 7 10.5 11.2 5.8"
              stroke={read ? Colors.bubbleMine : muted}
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={CHECK_LEN}
              animatedProps={checkProps}
            />
          )}
        </Svg>
      </Animated.View>
    </View>
  );
}
