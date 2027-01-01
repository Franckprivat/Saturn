import { memo, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { Image } from 'expo-image';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { emojiOnlyCount, fluentEmojiUrl, splitEmoji } from '@/lib/emoji/fluent';
import { isPlainText, parseRichText, type RichNode } from '@/lib/rich-text';
import { Fonts } from '@/constants/theme';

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
 * Texte d'un message avec ses émojis en Fluent, ses liens et sa mise en forme.
 * Un message fait seulement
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
  const nodes = parseRichText(text);
  if (isPlainText(nodes)) {
    if (parts.length === 1 && parts[0].type === 'text') return <Text style={style}>{text}</Text>;
    return <Text style={style}><EmojiRun text={text} fontSize={fontSize} /></Text>;
  }
  return <Text style={style}><RichNodes nodes={nodes} fontSize={fontSize} /></Text>;
});

/** Un bout de texte avec ses émojis en images, à la taille de la police. */
function EmojiRun({ text, fontSize }: { text: string; fontSize: number }) {
  const parts = splitEmoji(text);
  const size = Math.round(fontSize * 1.3);
  return (
    <>
      {parts.map((p, i) =>
        p.type === 'text' ? (
          p.text
        ) : (
          <View key={i} style={{ width: size, height: size * 0.9, justifyContent: 'center', alignItems: 'center' }}>
            <FluentEmoji emoji={p.text} size={size} />
          </View>
        ),
      )}
    </>
  );
}

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

/** Mise en forme façon WhatsApp : *gras*, _italique_, ~barré~, `code`, liens. */
function RichNodes({ nodes, fontSize }: { nodes: RichNode[]; fontSize: number }) {
  return (
    <>
      {nodes.map((n, i) => {
        switch (n.type) {
          case 'text':
            return <EmojiRun key={i} text={n.text} fontSize={fontSize} />;
          case 'link':
            return (
              <Text key={i} style={styles.link} accessibilityRole="link"
                onPress={() => { Linking.openURL(n.href).catch(() => {}); }}>
                {n.text}
              </Text>
            );
          case 'mention':
            return <Text key={i} style={{ fontFamily: Fonts.bold }}>{n.text}</Text>;
          case 'code':
            return <Text key={i} style={[styles.code, { fontSize: fontSize * 0.9 }]}>{n.text}</Text>;
          case 'bold':
            return <Text key={i} style={{ fontFamily: Fonts.bold }}><RichNodes nodes={n.children} fontSize={fontSize} /></Text>;
          case 'italic':
            return <Text key={i} style={{ fontFamily: Fonts.italic }}><RichNodes nodes={n.children} fontSize={fontSize} /></Text>;
          case 'strike':
            return <Text key={i} style={{ textDecorationLine: 'line-through' }}><RichNodes nodes={n.children} fontSize={fontSize} /></Text>;
        }
      })}
    </>
  );
}

const styles = StyleSheet.create({
  jumbo: { flexDirection: 'row', gap: 2, paddingVertical: 2 },
  link: { textDecorationLine: 'underline' },
  code: { fontFamily: MONO, backgroundColor: 'rgba(127,127,127,0.18)' },
});
