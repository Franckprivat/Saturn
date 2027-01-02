import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import type { ChatMessage } from '@/lib/types';
import { FluentEmoji } from '@/components/emoji/fluent-emoji';
import { EmojiPicker } from '@/components/emoji/emoji-picker';
import { addRecentEmoji } from '@/lib/emoji/recents';

/** Couleur de l'étoile des messages importants. */
export const STAR_COLOR = '#F5B301';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

export type MessageAction = 'reply' | 'forward' | 'copy' | 'star' | 'edit' | 'report' | 'deleteForMe' | 'deleteForAll';

interface Props {
  message: ChatMessage | null;
  myId?: string;
  mine: boolean;
  /** « Supprimer pour tout le monde » possible : son message de moins de 24 h, ou admin du groupe. */
  canDeleteForAll: boolean;
  /** Message déjà marqué important (étoile) par l'utilisateur. */
  starred?: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onAction: (action: MessageAction) => void;
}

/** Menu d'un message (appui long) : réactions rapides puis actions. */
export function MessageActions({ message, myId, mine, canDeleteForAll, starred, onClose, onReact, onAction }: Props) {
  const insets = useSafeAreaInsets();
  // « + » : le sélecteur complet remplace les actions dans la même feuille
  const [fullFor, setFullFor] = useState<string | null>(null);
  const full = !!message && fullFor === message.id;
  // « Supprimer » : le choix (pour moi / pour tous) remplace les actions, comme le dialogue du site
  const [deleteFor, setDeleteFor] = useState<string | null>(null);
  const confirmDelete = !!message && deleteFor === message.id;
  const items: { action: MessageAction | 'delete'; label: string; icon: IconName; danger?: boolean }[] = [
    { action: 'reply', label: 'Répondre', icon: 'arrow-undo-outline' },
  ];
  // Un chuchotement ne sort pas de son audience (règle du serveur)
  if (message && !message.isWhisper) items.push({ action: 'forward', label: 'Transférer', icon: 'arrow-redo-outline' });
  if (message?.content) items.push({ action: 'copy', label: 'Copier le texte', icon: 'copy-outline' });
  items.push({
    action: 'star',
    label: starred ? 'Retirer des importants' : 'Marquer comme important',
    icon: starred ? 'star' : 'star-outline',
  });
  if (mine && message?.content && message.type !== 'POLL') items.push({ action: 'edit', label: 'Modifier', icon: 'create-outline' });
  if (!mine && message && message.type !== 'SYSTEM') items.push({ action: 'report', label: 'Signaler', icon: 'flag-outline', danger: true });
  items.push({ action: 'delete', label: 'Supprimer', icon: 'trash-outline', danger: true });

  return (
    <Modal visible={!!message} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]} onPress={() => {}}>
          {full ? (
            <EmojiPicker onSelect={onReact} height={320} />
          ) : confirmDelete ? (
            <View style={styles.confirm}>
              <Text style={styles.confirmTitle}>Supprimer ce message ?</Text>
              <Text style={styles.confirmText}>
                {canDeleteForAll
                  ? 'La suppression pour tout le monde est possible pendant 24 h.'
                  : 'Le message sera masqué uniquement sur ce téléphone.'}
              </Text>
              {canDeleteForAll && (
                <Pressable
                  onPress={() => onAction('deleteForAll')}
                  style={({ pressed }) => [styles.confirmButton, { backgroundColor: Colors.danger }, pressed && { opacity: 0.85 }]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.confirmButtonText, { color: '#fff' }]}>Supprimer pour tout le monde</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => onAction('deleteForMe')}
                style={({ pressed }) => [styles.confirmButton, styles.confirmSecondary, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
              >
                <Text style={styles.confirmButtonText}>Supprimer pour moi</Text>
              </Pressable>
              <Pressable onPress={onClose} style={styles.confirmButton} accessibilityRole="button">
                <Text style={[styles.confirmButtonText, { color: Colors.muted }]}>Annuler</Text>
              </Pressable>
            </View>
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
                  onPress={() => (it.action === 'delete' ? setDeleteFor(message?.id ?? null) : onAction(it.action))}
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: Colors.hover }]}
                >
                  <Icon name={it.icon} size={21} color={it.danger ? Colors.error : it.icon === 'star' ? STAR_COLOR : Colors.text} />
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
  confirm: { gap: 8, paddingHorizontal: 4, paddingBottom: 4 },
  confirmTitle: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  confirmText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, marginBottom: 6 },
  confirmButton: { borderRadius: Radius.md, paddingVertical: 13, alignItems: 'center' },
  confirmSecondary: { backgroundColor: Colors.hover, borderWidth: StyleSheet.hairlineWidth, borderColor: Colors.border2 },
  confirmButtonText: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.text },
  itemText: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
}));
