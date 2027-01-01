import { Alert } from 'react-native';
import type { Choice } from '@/components/choice-sheet';
import { api } from '@/lib/api';
import { isMuted, type Conversation, type ConversationSettings } from '@/lib/types';
import { useChatStore } from '@/store/chat';

export type SettingsPatch = { pinned?: boolean; mute?: 'off' | '8h' | '1w' | 'always'; archived?: boolean };

/** Épingler, mettre en sourdine, archiver : réglages visibles par soi seul. */
export async function updateConversationSettings(conversationId: string, patch: SettingsPatch) {
  try {
    const s = await api<ConversationSettings>(`/conversations/${conversationId}/settings`, { method: 'PATCH', body: patch });
    useChatStore.getState().patchConversation(conversationId, { mySettings: s });
  } catch (e) {
    Alert.alert('Réglage impossible', (e as Error).message);
  }
}

/** Options d'une discussion (appui long dans la liste, comme WhatsApp). */
export function conversationChoices(conv: Conversation): Choice[] {
  const s = conv.mySettings;
  return [
    ...(!s?.archivedAt
      ? [{ key: 'pin', label: s?.pinnedAt ? 'Désépingler' : 'Épingler en haut', icon: (s?.pinnedAt ? 'pin-off-outline' : 'pin-outline') as Choice['icon'] }]
      : []),
    isMuted(s)
      ? { key: 'unmute', label: 'Réactiver les notifications', icon: 'notifications-outline' as Choice['icon'] }
      : { key: 'mute', label: 'Mettre en sourdine…', icon: 'notifications-off-outline' as Choice['icon'] },
    { key: 'archive', label: s?.archivedAt ? 'Désarchiver' : 'Archiver', icon: (s?.archivedAt ? 'unarchive-outline' : 'archive-outline') as Choice['icon'] },
  ];
}

export const MUTE_CHOICES: Choice[] = [
  { key: '8h', label: '8 heures', icon: 'notifications-off-outline' },
  { key: '1w', label: '1 semaine', icon: 'notifications-off-outline' },
  { key: 'always', label: 'Toujours', icon: 'notifications-off-outline' },
];

export const DISAPPEARING_CHOICES = [
  { seconds: 0, label: 'Désactivés' },
  { seconds: 86_400, label: '24 heures' },
  { seconds: 604_800, label: '7 jours' },
  { seconds: 7_776_000, label: '90 jours' },
];

export function disappearingLabel(seconds?: number | null) {
  return DISAPPEARING_CHOICES.find((c) => c.seconds === (seconds ?? 0))?.label ?? 'Activés';
}

/** Messages éphémères : les nouveaux messages s'effacent après la durée choisie. */
export async function setDisappearing(conversationId: string, seconds: number) {
  try {
    await api(`/conversations/${conversationId}/disappearing`, { method: 'PATCH', body: { seconds } });
    useChatStore.getState().patchConversation(conversationId, { disappearingSeconds: seconds || null });
  } catch (e) {
    Alert.alert('Réglage impossible', (e as Error).message);
  }
}
