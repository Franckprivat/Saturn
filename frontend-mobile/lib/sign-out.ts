import { Alert } from 'react-native';
import { authClient } from '@/lib/auth-client';
import { disconnectSocket } from '@/lib/socket';
import { useChatStore } from '@/store/chat';
import { usePresenceStore } from '@/store/presence';
import { useSessionStore } from '@/store/session';

/** Demande confirmation puis déconnecte ce téléphone et vide les données en mémoire. */
export function confirmSignOut() {
  Alert.alert('Se déconnecter ?', undefined, [
    { text: 'Annuler', style: 'cancel' },
    {
      text: 'Se déconnecter',
      style: 'destructive',
      onPress: async () => {
        disconnectSocket();
        try {
          await authClient.signOut();
        } finally {
          useChatStore.getState().reset();
          usePresenceStore.getState().reset();
          useSessionStore.getState().setProfile(null);
        }
      },
    },
  ]);
}
