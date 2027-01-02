import { useEffect, useState } from 'react';
import { Switch, Text } from 'react-native';
import { ChoiceSheet } from '@/components/ui/choice-sheet';
import { LockCodeSheet } from '@/components/chat/contact-sheets';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { useChatExtrasStore } from '@/store/chat-extras';
import { Card, Row } from '@/components/ui/info';
import {
  DISAPPEARING_CHOICES,
  MUTE_CHOICES,
  disappearingLabel,
  setDisappearing,
  updateConversationSettings,
} from '@/lib/conversation-settings';
import { isMuted } from '@/lib/types';
import { useChatStore } from '@/store/chat';

/** Fiche contact / infos du groupe : notifications, messages éphémères et verrouillage. */
export function ConversationSettingsCard({ conversationId }: { conversationId: string }) {
  const conv = useChatStore((s) => s.conversations.find((c) => c.id === conversationId));
  const [sheet, setSheet] = useState<'mute' | 'disappearing' | null>(null);
  const [lockSheet, setLockSheet] = useState<'create' | 'verify' | null>(null);
  const { lockEnabled, loadLock } = useChatExtrasStore();
  useEffect(() => {
    if (lockEnabled === null) loadLock().catch(() => {});
  }, [lockEnabled, loadLock]);
  if (!conv) return null;
  const locked = !!conv.mySettings?.lockedAt;
  const toggleLock = () => {
    if (locked) setLockSheet('verify');
    else if (!lockEnabled) setLockSheet('create');
    else void updateConversationSettings(conv.id, { locked: true });
  };
  const muted = isMuted(conv.mySettings);
  const mutedForever = muted && new Date(conv.mySettings!.mutedUntil!).getFullYear() > 9000;
  const mutedLabel = !muted
    ? 'Activées'
    : mutedForever
      ? 'Coupées'
      : `Coupées jusqu'à ${new Date(conv.mySettings!.mutedUntil!).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`;

  return (
    <>
      <Card>
        <Row
          icon={muted ? 'notifications-off-outline' : 'notifications-outline'}
          label="Notifications"
          value={mutedLabel}
          onPress={() => (muted ? void updateConversationSettings(conv.id, { mute: 'off' }) : setSheet('mute'))}
        />
        <Row
          icon="timer-outline"
          label="Messages éphémères"
          value={disappearingLabel(conv.disappearingSeconds)}
          onPress={() => setSheet('disappearing')}
        />
        <Row
          icon="lock-closed-outline"
          label="Verrouiller la discussion"
          onPress={toggleLock}
          trailing={
            <Switch
              value={locked}
              onValueChange={toggleLock}
              trackColor={{ true: Colors.primary, false: Colors.border2 }}
              thumbColor="#fff"
              accessibilityLabel="Verrouiller la discussion"
            />
          }
          last
        />
      </Card>
      <Text style={styles.hint}>
        {locked
          ? 'Rangée dans « Discussions verrouillées », elle s’ouvre avec ton code secret.'
          : 'Verrouillée, elle quitte la liste et s’ouvre seulement avec ton code secret.'}
      </Text>
      <LockCodeSheet
        visible={!!lockSheet}
        mode={lockSheet ?? 'verify'}
        onClose={() => setLockSheet(null)}
        onDone={(code) => {
          setLockSheet(null);
          void updateConversationSettings(conv.id, locked ? { locked: false, lockCode: code } : { locked: true });
        }}
      />
      <ChoiceSheet
        visible={sheet === 'mute'}
        title="Mettre en sourdine"
        subtitle="Tu ne seras plus notifié des nouveaux messages de cette discussion."
        choices={MUTE_CHOICES}
        onChoose={(k) => void updateConversationSettings(conv.id, { mute: k as '8h' | '1w' | 'always' })}
        onClose={() => setSheet(null)}
      />
      <ChoiceSheet
        visible={sheet === 'disappearing'}
        title="Messages éphémères"
        subtitle="Les nouveaux messages disparaissent pour tout le monde après la durée choisie."
        choices={DISAPPEARING_CHOICES.map((c) => ({
          key: String(c.seconds),
          label: c.label,
          selected: (conv.disappearingSeconds ?? 0) === c.seconds,
        }))}
        onChoose={(k) => void setDisappearing(conv.id, Number(k))}
        onClose={() => setSheet(null)}
      />
    </>
  );
}

const styles = themedStyles(() => ({
  hint: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint, paddingHorizontal: 6, marginTop: -10, lineHeight: 16 },
}));
