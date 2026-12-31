import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Image } from 'expo-image';
import QRCode from 'qrcode';

interface Props {
  value: string;
  size: number;
  color?: string;
  /** Logo de Saturn au centre (le code reste lisible grâce à la correction H). */
  logo?: boolean;
}

/** QR code dessiné en SVG, sans module natif en plus (marche dans Expo Go). */
export function QrCode({ value, size, color = '#2B2A27', logo = true }: Props) {
  const { path, count } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'H' });
    const n = qr.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
      }
    }
    return { path: d, count: n };
  }, [value]);

  const mark = Math.round(size * 0.2);
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`}>
        <Rect width={count} height={count} fill="#FFFFFF" />
        <Path d={path} fill={color} />
      </Svg>
      {logo && (
        <View
          style={{
            position: 'absolute',
            left: (size - mark) / 2 - 4,
            top: (size - mark) / 2 - 4,
            width: mark + 8,
            height: mark + 8,
            borderRadius: 10,
            backgroundColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Image source={require('@/assets/images/qr-logo.png')} style={{ width: mark, height: mark }} />
        </View>
      )}
    </View>
  );
}
