import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import type { ChatMessage } from '@/lib/types';
import { FluentEmoji } from '@/components/emoji/fluent-emoji';
import { EmojiPicker } from '@/components/emoji/emoji-picker';
import { addRecentEmoji } from '@/lib/emoji/recents';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

type Action = 'reply' | 'copy' | 'edit' | 'delete';

interface Props {
  message: ChatMessage | null;
  myId?: string;
  mine: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onAction: (action: Action) => void;
}

/** Menu d'un message (appui long) : réactions rapides puis actions. */
export function MessageActions({ message, myId, mine, onClose, onReact, onAction }: Props) {
  const insets = useSafeAreaInsets();
  // « + » : le sélecteur complet remplace les actions dans la même feuille
  const [fullFor, setFullFor] = useState<string | null>(null);
  const full = !!message && fullFor === message.id;
  const items: { action: Action; label: string; icon: IconName; danger?: boolean }[] = [
    { action: 'reply', label: 'Répondre', icon: 'arrow-undo-outline' },
  ];
  if (message?.content) items.push({ action: 'copy', label: 'Copier le texte', icon: 'copy-outline' });
  if (mine && message?.content) items.push({ action: 'edit', label: 'Modifier', icon: 'create-outline' });
  if (mine) items.push({ action: 'delete', label: 'Supprimer', icon: 'trash-outline', danger: true });

  return (
    <Modal visible={!!message} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]} onPress={() => {}}>
          {full ? (
            <EmojiPicker onSelect={onReact} height={320} />
          ) : (
            <>
              <View style={styles.reactions}>
                {QUICK_REACTIONS.map((e) => {
                  const reacted = message?.reactions?.some((r) => r.emoji === e && r.userId === myId);
                  return (
                    <Pressable
                      key={e}
                      onPress={() => { addRecentEmoji(e); onReact(e); }}
                      style={({ pressed }) => [styles.emoji, reacted && styles.emojiActive, pressed && { transform: [{ scale: 1.25 }] }]}
                      accessibilityLabel={`Réagir ${e}`}
                    >
                      <FluentEmoji emoji={e} size={32} />
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setFullFor(message?.id ?? null)}
                  style={({ pressed }) => [styles.emoji, styles.more, pressed && { opacity: 0.7 }]}
                  accessibilityLabel="Autres réactions"
                >
                  <Icon name="add" size={24} color={Colors.muted} />
                </Pressable>
              </View>
              {items.map((it) => (
                <Pressable
                  key={it.action}
                  onPress={() => onAction(it.action)}
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: Colors.hover }]}
                >
                  <Icon name={it.icon} size={21} color={it.danger ? Colors.error : Colors.text} />
                  <Text style={[styles.itemText, it.danger && { color: Colors.error }]}>{it.label}</Text>
                </Pressable>
              ))}
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = themedStyles(() => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingTop: 16,
    paddingHorizontal: 12,
  },
  reactions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: Colors.sidebar,
    borderRadius: Radius.xl,
    paddingVertical: 6,
    alignItems: 'center',
    marginBottom: 8,
  },
  emoji: { padding: 5, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  more: { width: 42, height: 42, backgroundColor: Colors.surface },
  emojiActive: { backgroundColor: Colors.primarySoft },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 12, borderRadius: Radius.md },
  itemText: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
}));
