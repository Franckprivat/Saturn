import { create } from 'zustand';
import { api } from '@/lib/api';

/** Liste personnelle de discussions (« Famille », « Travail »…). */
export interface ChatList {
  id: string;
  name: string;
  conversationIds: string[];
}

interface ChatExtrasState {
  lists: ChatList[];
  listsLoaded: boolean;
  /** Un code secret existe pour les discussions verrouillées (null = pas encore chargé). */
  lockEnabled: boolean | null;
  /** Discussions verrouillées ouvertes jusqu'à la fermeture de l'appli (ou « Reverrouiller »). */
  unlocked: boolean;

  loadLists: () => Promise<void>;
  createList: (name: string, conversationIds?: string[]) => Promise<ChatList>;
  deleteList: (id: string) => Promise<void>;
  setInList: (listId: string, conversationId: string, inList: boolean) => Promise<void>;

  loadLock: () => Promise<void>;
  setLockCode: (code: string) => Promise<void>;
  verifyLockCode: (code: string) => Promise<void>;
  relock: () => void;
  reset: () => void;
}

const replace = (lists: ChatList[], next: ChatList) => lists.map((l) => (l.id === next.id ? next : l));

/** Listes de discussions et code secret, partagés par la liste des discussions et la fiche contact. */
export const useChatExtrasStore = create<ChatExtrasState>((set) => ({
  lists: [],
  listsLoaded: false,
  lockEnabled: null,
  unlocked: false,

  loadLists: async () => {
    const lists = await api<ChatList[]>('/chat-lists');
    set({ lists, listsLoaded: true });
  },
  createList: async (name, conversationIds) => {
    const list = await api<ChatList>('/chat-lists', { method: 'POST', body: { name, conversationIds } });
    set((s) => ({ lists: [...s.lists, list] }));
    return list;
  },
  deleteList: async (id) => {
    await api(`/chat-lists/${id}`, { method: 'DELETE' });
    set((s) => ({ lists: s.lists.filter((l) => l.id !== id) }));
  },
  setInList: async (listId, conversationId, inList) => {
    const list = await api<ChatList>(`/chat-lists/${listId}/conversations/${conversationId}`, {
      method: inList ? 'PUT' : 'DELETE',
    });
    set((s) => ({ lists: replace(s.lists, list) }));
  },

  loadLock: async () => {
    const { enabled } = await api<{ enabled: boolean }>('/chat-lock');
    set({ lockEnabled: enabled });
  },
  setLockCode: async (code) => {
    await api('/chat-lock', { method: 'PUT', body: { code } });
    set({ lockEnabled: true, unlocked: true });
  },
  verifyLockCode: async (code) => {
    await api('/chat-lock/verify', { method: 'POST', body: { code } });
    set({ unlocked: true });
  },
  relock: () => set({ unlocked: false }),
  reset: () => set({ lists: [], listsLoaded: false, lockEnabled: null, unlocked: false }),
}));
