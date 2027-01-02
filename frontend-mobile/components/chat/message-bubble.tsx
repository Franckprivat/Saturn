import { ProfileCard } from '@/components/chat/profile-card';
import { PollCard } from '@/components/chat/poll-card';
import { memo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Icon } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/avatar';
import { VoiceMessage } from '@/components/chat/voice-message';
import { ReadReceipt } from '@/components/chat/read-receipt';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { displayName, formatTime } from '@/lib/format';
import { makeConvTheme, useConvTheme } from '@/lib/conv-theme';
import { mediaUrl } from '@/lib/media';
import type { ChatMessage } from '@/lib/types';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { EmojiText, FluentEmoji } from '@/components/emoji/fluent-emoji';
import { emojiOnlyCount } from '@/lib/emoji/fluent';
import { STAR_COLOR } from '@/components/chat/message-actions';

interface Props {
  message: ChatMessage;
  myId?: string;
  /** Afficher le nom et l'avatar de l'auteur (groupes et salons) */
  showSender: boolean;
  /** Premier message d'une série du même auteur */
  firstOfGroup: boolean;
  onLongPress: (m: ChatMessage) => void;
  onToggleReaction: (m: ChatMessage, emoji: string) => void;
  onOpenImage: (url: string) => void;
  /** Marqué important (étoile) par l'utilisateur. */
  starred?: boolean;
  /** Couleur de la conversation (fiche contact). Absent = couleur de l'écran. */
  tint?: string;
}

/** Une seule coche : envoyé · distribué (cerclée) · lu (pastille pleine) */
function Ticks({ message, myId }: { message: ChatMessage; myId?: string }) {
  const read = message.readBy?.some((r) => r.userId !== myId);
  const delivered = read || message.deliveredTo?.some((r) => r.userId !== myId);
  return <ReadReceipt status={read ? 'read' : delivered ? 'delivered' : 'sent'} />;
}

function groupReactions(message: ChatMessage, myId?: string) {
  const map = new Map<string, { count: number; mine: boolean }>();
  for (const r of message.reactions ?? []) {
    const entry = map.get(r.emoji) ?? { count: 0, mine: false };
    entry.count++;
    if (r.userId === myId) entry.mine = true;
    map.set(r.emoji, entry);
  }
  return [...map.entries()];
}

export const MessageBubble = memo(function MessageBubble({
  message: m,
  myId,
  showSender,
  firstOfGroup,
  onLongPress,
  onToggleReaction,
  onOpenImage,
  starred,
  tint,
}: Props) {
  const convTheme = useConvTheme();
  const theme = tint && tint !== convTheme.accent ? makeConvTheme(`${tint}|${tint}`) : convTheme;
  if (m.type === 'SYSTEM') {
    return (
      <View style={styles.system}>
        <Text style={styles.systemText}>
          <Text style={{ fontFamily: Fonts.bold }}>{displayName(m.sender)}</Text> {m.content}
        </Text>
      </View>
    );
  }

  // Carte de contact (« Envoyer mon profil »)
  if (m.type === 'PROFILE' && !m.deletedAt && m.metadata) {
    return <ProfileCard message={m} mine={m.sender?.id === myId} onLongPress={() => onLongPress(m)} />;
  }

  // Sondage
  if (m.type === 'POLL' && !m.deletedAt) {
    return <PollCard message={m} myId={myId} onLongPress={() => onLongPress(m)} />;
  }

  const mine = m.sender?.id === myId;
  const deleted = !!m.deletedAt;
  const image = !deleted && m.fileType?.startsWith('image/') ? mediaUrl(m.fileUrl) : undefined;
  const voice = !deleted && m.fileType?.startsWith('audio/') ? mediaUrl(m.fileUrl) : undefined;
  const file = !deleted && m.fileUrl && !image && !voice ? mediaUrl(m.fileUrl) : undefined;
  const reactions = groupReactions(m, myId);
  const fg = mine ? Colors.white : Colors.text;
  // Un à trois émojis seuls : affichés en grand, sans bulle
  const bigEmoji = !deleted && !m.fileUrl && !m.replyTo && emojiOnlyCount(m.content) > 0;
  // Photo seule : affichée telle quelle, sans bulle colorée autour (comme sur le site)
  const photoOnly = !!image && !m.content && !m.replyTo && !m.isWhisper && !m.metadata?.forwarded && !(showSender && !mine && firstOfGroup);
  const subtle = mine ? 'rgba(255,255,255,0.75)' : Colors.faint;

  return (
    <View style={[styles.line, mine ? styles.lineMine : styles.lineOther, firstOfGroup && { marginTop: 12 }]}>
      {showSender && !mine && (
        <View style={styles.avatarSlot}>{firstOfGroup && <Avatar user={m.sender} size={30} />}</View>
      )}
      <View style={{ maxWidth: '80%', alignItems: mine ? 'flex-end' : 'flex-start' }}>
        <Pressable
          onLongPress={() => !deleted && onLongPress(m)}
          delayLongPress={300}
          style={[
            styles.bubble,
            photoOnly
              ? styles.bubblePhoto
              : mine
                ? [styles.bubbleMine, { backgroundColor: theme.accent, backgroundImage: theme.bubbleImage }]
                : styles.bubbleOther,
            m.isWhisper && styles.whisper,
            image && !m.content && !photoOnly && { padding: 4 },
            bigEmoji && styles.bubbleEmoji,
          ]}
        >
          {showSender && !mine && firstOfGroup && <Text style={[styles.sender, { color: theme.accent }]}>{displayName(m.sender)}</Text>}
          {m.isWhisper && (
            <Text style={[styles.meta, { color: subtle, marginBottom: 2 }]}>Chuchotement</Text>
          )}
          {!!m.metadata?.forwarded && !deleted && (
            <View style={styles.forwarded}>
              <Icon name="arrow-redo-outline" size={12} color={subtle} />
              <Text style={[styles.meta, styles.forwardedText, { color: subtle }]}>Transféré</Text>
            </View>
          )}
          {m.replyTo && !deleted && (
            <View style={[styles.reply, { borderLeftColor: theme.accent, backgroundColor: theme.soft }, mine && { backgroundColor: 'rgba(255,255,255,0.18)', borderLeftColor: '#fff' }]}>
              <Text style={[styles.replyName, { color: theme.accent }, mine && { color: '#fff' }]} numberOfLines={1}>
                {displayName(m.replyTo.sender)}
              </Text>
              <Text style={[styles.replyText, { color: mine ? 'rgba(255,255,255,0.85)' : Colors.muted }]} numberOfLines={2}>
                {m.replyTo.deletedAt
                  ? 'Message supprimé'
                  : m.replyTo.content || (m.replyTo.fileType?.startsWith('image/') ? 'Photo' : m.replyTo.fileType?.startsWith('audio/') ? 'Message vocal' : 'Fichier')}
              </Text>
            </View>
          )}
          {image && (
            <Pressable onPress={() => onOpenImage(image)} onLongPress={() => onLongPress(m)}>
              <ChatPhoto uri={image} bare={photoOnly} />
            </Pressable>
          )}
          {voice && <VoiceMessage url={voice} mine={mine} fileType={m.fileType} tint={theme.accent} />}
          {file && (
            <Pressable onPress={() => Linking.openURL(file)} style={styles.file}>
              <Icon name="document-attach" size={22} color={fg} />
              <Text style={[styles.text, { color: fg, flexShrink: 1 }]} numberOfLines={1}>
                {m.fileName || 'Fichier'}
              </Text>
            </Pressable>
          )}
          {deleted ? (
            <Text style={[styles.text, styles.deleted, { color: subtle }]}>Message supprimé</Text>
          ) : m.content && !voice ? (
            <EmojiText text={m.content} style={[styles.text, { color: fg }, image && { paddingHorizontal: 6, paddingTop: 4 }]} />
          ) : null}
          <View style={[styles.footer, image && !m.content && styles.footerOnImage, bigEmoji && mine && styles.footerOnEmoji]}>
            {starred && !deleted && <Icon name="star" size={11} color={STAR_COLOR} />}
            {m.editedAt && !deleted && <Text style={[styles.meta, { color: subtle }]}>modifié</Text>}
            <Text style={[styles.meta, { color: image && !m.content ? '#fff' : subtle }]}>{formatTime(m.createdAt)}</Text>
            {mine && !deleted && <Ticks message={m} myId={myId} />}
          </View>
        </Pressable>
        {reactions.length > 0 && (
          <View style={styles.reactions}>
            {reactions.map(([emoji, { count, mine: reacted }]) => (
              <Pressable
                key={emoji}
                onPress={() => onToggleReaction(m, emoji)}
                style={[styles.reaction, reacted && { borderColor: theme.accent, backgroundColor: theme.soft }]}
              >
                {/* Rebond quand la réaction arrive ou que son compte change */}
                <Animated.View key={count} entering={ZoomIn.duration(180)}>
                  <FluentEmoji emoji={emoji} size={17} />
                </Animated.View>
                {count > 1 && <Text style={styles.reactionCount}>{count}</Text>}
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
});

/** Largeur des photos ; la hauteur suit leur format, dans des limites raisonnables. */
const PHOTO_W = 240;

/** Photo d'un message, à son format réel (portrait, paysage) une fois chargée. */
function ChatPhoto({ uri, bare }: { uri: string; bare: boolean }) {
  const [ratio, setRatio] = useState(1);
  const height = Math.min(320, Math.max(150, PHOTO_W / ratio));
  return (
    <Image
      source={{ uri }}
      style={[styles.image, { width: PHOTO_W, height }, bare && styles.imageBare]}
      contentFit="cover"
      transition={150}
      onLoad={(e) => {
        const { width, height: h } = e.source;
        if (width && h) setRatio(width / h);
      }}
    />
  );
}

const styles = themedStyles(() => ({
  line: { flexDirection: 'row', paddingHorizontal: 12, marginTop: 4, alignItems: 'flex-end' },
  lineMine: { justifyContent: 'flex-end' },
  lineOther: { justifyContent: 'flex-start' },
  avatarSlot: { width: 30, marginRight: 6 },
  bubble: { borderRadius: Radius.lg, paddingHorizontal: 13, paddingVertical: 8 },
  bubbleMine: { backgroundColor: Colors.bubbleMine, borderBottomRightRadius: 4 },
  bubbleOther: {
    backgroundColor: Colors.bubbleOther,
    borderBottomLeftRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  bubbleEmoji: { backgroundColor: 'transparent', borderWidth: 0, paddingHorizontal: 2 },
  bubblePhoto: { backgroundColor: 'transparent', borderWidth: 0, paddingHorizontal: 0, paddingVertical: 0 },
  whisper: { borderStyle: 'dashed', borderWidth: 1, borderColor: Colors.secondary },
  sender: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.primaryText, marginBottom: 2 },
  text: { fontSize: 16, fontFamily: Fonts.regular, lineHeight: 21 },
  deleted: { fontFamily: Fonts.italic },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 2 },
  footerOnImage: {
    position: 'absolute',
    right: 10,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  // Heure et coches lisibles sous un grand émoji (pas de bulle derrière)
  footerOnEmoji: { alignSelf: 'flex-end', backgroundColor: Colors.bubbleMine, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 },
  meta: { fontSize: 11, fontFamily: Fonts.regular },
  forwarded: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  forwardedText: { fontStyle: 'italic' },
  reply: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 4,
  },
  replyName: { fontSize: 12, fontFamily: Fonts.bold, color: Colors.primaryText },
  replyText: { fontSize: 13, fontFamily: Fonts.regular },
  image: { borderRadius: Radius.md, backgroundColor: Colors.active },
  imageBare: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border2 },
  file: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -4, paddingHorizontal: 6 },
  reaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Colors.border2,
  },
  reactionCount: { fontSize: 12, color: Colors.muted, fontFamily: Fonts.semibold },
  system: { alignItems: 'center', marginVertical: 8, paddingHorizontal: 24 },
  systemText: {
    fontSize: 12, fontFamily: Fonts.regular,
    color: Colors.muted,
    backgroundColor: Colors.sidebar,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
    textAlign: 'center',
  },
}));
