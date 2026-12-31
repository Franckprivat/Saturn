import { memo, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { Image } from 'expo-image';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { emojiOnlyCount, fluentEmojiUrl, splitEmoji } from '@/lib/emoji/fluent';

/**
 * Un émoji dessiné avec Fluent Emoji (images mises en cache sur l'appareil).
 * Sans image, ou si elle ne charge pas, l'émoji du système reste affiché.
 */
export const FluentEmoji = memo(function FluentEmoji({ emoji, size = 22 }: { emoji: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const url = fluentEmojiUrl(emoji);
  if (!url || failed) return <Text style={{ fontSize: size * 0.82, lineHeight: size * 1.1 }}>{emoji}</Text>;
  return (
    <Image
      source={{ uri: url }}
      style={{ width: size, height: size }}
      contentFit="contain"
      cachePolicy="memory-disk"
      recyclingKey={url}
      transition={100}
      accessibilityLabel={emoji}
      onError={() => setFailed(true)}
    />
  );
});

/**
 * Texte d'un message avec ses émojis en Fluent. Un message fait seulement
 * d'un à trois émojis est affiché en grand (avec un petit rebond).
 */
export const EmojiText = memo(function EmojiText({
  text,
  style,
  fontSize = 16,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  fontSize?: number;
}) {
  const only = emojiOnlyCount(text);
  const parts = splitEmoji(text);
  if (only) {
    const size = only === 1 ? 56 : only === 2 ? 46 : 40;
    return (
      <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.jumbo}>
        {parts.filter((p) => p.type === 'emoji').map((p, i) => (
          <FluentEmoji key={i} emoji={p.text} size={size} />
        ))}
      </Animated.View>
    );
  }
  if (parts.length === 1 && parts[0].type === 'text') return <Text style={style}>{text}</Text>;
  const size = Math.round(fontSize * 1.3);
  return (
    <Text style={style}>
      {parts.map((p, i) =>
        p.type === 'text' ? (
          p.text
        ) : (
          // Un émoji dans le texte : image en ligne, à la taille de la police
          <View key={i} style={{ width: size, height: size * 0.9, justifyContent: 'center', alignItems: 'center' }}>
            <FluentEmoji emoji={p.text} size={size} />
          </View>
        ),
      )}
    </Text>
  );
});

const styles = StyleSheet.create({
  jumbo: { flexDirection: 'row', gap: 2, paddingVertical: 2 },
});
