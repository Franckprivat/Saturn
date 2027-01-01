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
  /** Discussions verrouillées ouvertes pour cette visite (retombe à false au rechargement). */
  unlocked: boolean;

  loadLists: () => Promise<void>;
  createList: (name: string, conversationIds?: string[]) => Promise<ChatList>;
  renameList: (id: string, name: string) => Promise<void>;
  deleteList: (id: string) => Promise<void>;
  setInList: (listId: string, conversationId: string, inList: boolean) => Promise<void>;

  loadLock: () => Promise<void>;
  setLockCode: (code: string, currentCode?: string) => Promise<void>;
  verifyLockCode: (code: string) => Promise<void>;
  removeLockCode: (code: string) => Promise<void>;
  relock: () => void;
  reset: () => void;
}

const replace = (lists: ChatList[], next: ChatList) => lists.map((l) => (l.id === next.id ? next : l));

/**
 * Listes de discussions et code secret des discussions verrouillées, partagés
 * par la liste des discussions et la fiche contact.
 */
export const useChatExtrasStore = create<ChatExtrasState>((set) => ({
  lists: [],
  listsLoaded: false,
  lockEnabled: null,
  unlocked: false,

  loadLists: async () => {
    const { data } = await api.get<ChatList[]>('/chat-lists');
    set({ lists: data, listsLoaded: true });
  },
  createList: async (name, conversationIds) => {
    const { data } = await api.post<ChatList>('/chat-lists', { name, conversationIds });
    set((s) => ({ lists: [...s.lists, data] }));
    return data;
  },
  renameList: async (id, name) => {
    const { data } = await api.patch<ChatList>(`/chat-lists/${id}`, { name });
    set((s) => ({ lists: replace(s.lists, data) }));
  },
  deleteList: async (id) => {
    await api.delete(`/chat-lists/${id}`);
    set((s) => ({ lists: s.lists.filter((l) => l.id !== id) }));
  },
  setInList: async (listId, conversationId, inList) => {
    const url = `/chat-lists/${listId}/conversations/${conversationId}`;
    const { data } = inList ? await api.put<ChatList>(url) : await api.delete<ChatList>(url);
    set((s) => ({ lists: replace(s.lists, data) }));
  },

  loadLock: async () => {
    const { data } = await api.get<{ enabled: boolean }>('/chat-lock');
    set({ lockEnabled: data.enabled });
  },
  setLockCode: async (code, currentCode) => {
    await api.put('/chat-lock', { code, currentCode });
    set({ lockEnabled: true, unlocked: true });
  },
  verifyLockCode: async (code) => {
    await api.post('/chat-lock/verify', { code });
    set({ unlocked: true });
  },
  removeLockCode: async (code) => {
    await api.delete('/chat-lock', { data: { code } });
    set({ lockEnabled: false, unlocked: false });
  },
  relock: () => set({ unlocked: false }),
  reset: () => set({ lists: [], listsLoaded: false, lockEnabled: null, unlocked: false }),
}));
