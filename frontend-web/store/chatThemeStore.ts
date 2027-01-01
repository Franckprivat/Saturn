import { create } from 'zustand';
import { api } from '@/lib/api';

/** Thème par défaut des discussions (profil), partagé par la discussion et les réglages. */
interface ChatThemeState {
  wallpaper: string | null;
  bubble: string | null;
  loaded: boolean;
  load: () => Promise<void>;
  /** Enregistre le thème par défaut (PATCH /users/me). */
  saveDefault: (wallpaper: string | null, bubble: string | null) => Promise<void>;
}

export const useChatThemeStore = create<ChatThemeState>((set) => ({
  wallpaper: null,
  bubble: null,
  loaded: false,
  load: async () => {
    const { data } = await api.get('/users/me');
    set({ wallpaper: data?.chatWallpaper ?? null, bubble: data?.chatBubble ?? null, loaded: true });
  },
  saveDefault: async (wallpaper, bubble) => {
    await api.patch('/users/me', { chatWallpaper: wallpaper, chatBubble: bubble });
    set({ wallpaper, bubble, loaded: true });
  },
}));
