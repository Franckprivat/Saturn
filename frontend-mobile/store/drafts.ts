import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { create } from 'zustand';

/**
 * Brouillons : le message commencé dans une discussion y reste quand on la
 * quitte, avec « Brouillon : … » dans la liste (comme WhatsApp et Telegram,
 * et comme frontend-web/store/draftStore.ts). Gardés dans un fichier de
 * l'appli, par compte (localStorage sur la version web).
 */

const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, '_');
const storageKey = (me: string) => `saturn_drafts_${safe(me)}`;

async function read(me: string): Promise<Record<string, string>> {
  try {
    if (Platform.OS === 'web') return JSON.parse(localStorage.getItem(storageKey(me)) || '{}');
    const file = new File(Paths.document, `${storageKey(me)}.json`);
    return file.exists ? JSON.parse(await file.text()) : {};
  } catch {
    return {};
  }
}

let writeTimer: ReturnType<typeof setTimeout> | null = null;
/** Écriture groupée : pas un accès disque à chaque touche. */
function scheduleWrite(me: string, drafts: Record<string, string>) {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(async () => {
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem(storageKey(me), JSON.stringify(drafts));
        return;
      }
      const file = new File(Paths.document, `${storageKey(me)}.json`);
      if (!file.exists) file.create();
      await file.write(JSON.stringify(drafts));
    } catch {
      /* le brouillon reste en mémoire jusqu'à la fermeture de l'appli */
    }
  }, 600);
}

interface DraftState {
  me: string | null;
  drafts: Record<string, string>;
  load: (me: string) => Promise<void>;
  setDraft: (conversationId: string, text: string) => void;
}

export const useDraftStore = create<DraftState>((set, get) => ({
  me: null,
  drafts: {},

  load: async (me) => {
    if (get().me === me) return;
    set({ me, drafts: {} });
    const drafts = await read(me);
    if (get().me === me) set({ drafts });
  },

  setDraft: (conversationId, text) => {
    const { me, drafts: current } = get();
    const had = conversationId in current;
    if (!text.trim() && !had) return;
    if (text.trim() && current[conversationId] === text) return;
    const drafts = { ...current };
    if (text.trim()) drafts[conversationId] = text.slice(0, 4000);
    else delete drafts[conversationId];
    set({ drafts });
    if (me) scheduleWrite(me, drafts);
  },
}));
