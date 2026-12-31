import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { create } from 'zustand';

/**
 * « Supprimer pour moi » : masquage local d'un message (comme
 * frontend-web/lib/hiddenMessages.ts). Le message reste chez les autres
 * participants : seul ce téléphone le cache.
 *
 * La liste peut dépasser la taille conseillée de SecureStore : elle est gardée
 * dans un fichier de l'appli (localStorage sur la version web).
 */

const MAX_HIDDEN = 1000;
const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, '_');
const storageKey = (me: string) => `saturn_hidden_messages_${safe(me)}`;

async function read(me: string): Promise<string[]> {
  try {
    if (Platform.OS === 'web') return JSON.parse(localStorage.getItem(storageKey(me)) || '[]');
    const file = new File(Paths.document, `${storageKey(me)}.json`);
    return file.exists ? JSON.parse(await file.text()) : [];
  } catch {
    return [];
  }
}

async function write(me: string, ids: string[]) {
  try {
    if (Platform.OS === 'web') {
      localStorage.setItem(storageKey(me), JSON.stringify(ids));
      return;
    }
    const file = new File(Paths.document, `${storageKey(me)}.json`);
    if (!file.exists) file.create();
    await file.write(JSON.stringify(ids));
  } catch {
    /* le masquage reste valable jusqu'à la fermeture de l'appli */
  }
}

interface HiddenState {
  me: string | null;
  ids: Set<string>;
  load: (me: string) => Promise<void>;
  hide: (messageId: string) => Promise<void>;
}

export const useHiddenMessagesStore = create<HiddenState>((set, get) => ({
  me: null,
  ids: new Set(),

  load: async (me) => {
    if (get().me === me) return;
    set({ me, ids: new Set() });
    const list = await read(me);
    if (get().me === me) set({ ids: new Set(list) });
  },

  hide: async (messageId) => {
    const { me, ids } = get();
    if (!me) return;
    const list = [...ids, messageId].slice(-MAX_HIDDEN);
    set({ ids: new Set(list) });
    await write(me, list);
  },
}));
