import type { ComponentProps } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type StyleProp, type TextStyle } from 'react-native';

import { fontFor } from '@/constants/theme';

/**
 * Text et TextInput en Roboto. React Native n'a pas de police globale :
 * l'app importe ces deux composants à la place de ceux de react-native.
 */
function roboto(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) return style; // police choisie explicitement
  return [style, { fontFamily: fontFor(flat.fontWeight, flat.fontStyle), fontWeight: 'normal', fontStyle: 'normal' }];
}

export function Text({ style, ...rest }: ComponentProps<typeof RNText>) {
  return <RNText {...rest} style={roboto(style)} />;
}

export function TextInput({ style, ...rest }: ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...rest} style={roboto(style)} />;
}
