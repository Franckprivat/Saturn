import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Brouillons : le message commencé dans une discussion y reste quand on en
 * ouvre une autre (et après un rechargement), avec « Brouillon : … » dans la
 * liste des discussions, comme WhatsApp et Telegram.
 */
interface DraftState {
  drafts: Record<string, string>;
  setDraft: (conversationId: string, text: string) => void;
  clearDraft: (conversationId: string) => void;
  reset: () => void;
}

export const useDraftStore = create<DraftState>()(
  persist(
    (set) => ({
      drafts: {},
      setDraft: (conversationId, text) =>
        set((s) => {
          const drafts = { ...s.drafts };
          if (text.trim()) drafts[conversationId] = text.slice(0, 4000);
          else delete drafts[conversationId];
          return { drafts };
        }),
      clearDraft: (conversationId) =>
        set((s) => {
          if (!(conversationId in s.drafts)) return s;
          const drafts = { ...s.drafts };
          delete drafts[conversationId];
          return { drafts };
        }),
      reset: () => set({ drafts: {} }),
    }),
    { name: 'saturn_drafts' },
  ),
);
