import { useEffect, useMemo } from 'react';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { api } from '@/lib/api';
import { effectiveTheme } from '@/lib/conv-theme';
import type { ConversationSettings } from '@/lib/types';
import { useChatStore } from '@/store/chat';
import { useSessionStore } from '@/store/session';

/**
 * Réglages d'une conversation qui n'affectent jamais l'autre personne :
 * - le surnom du contact, gardé sur ce téléphone ;
 * - le thème (fond + couleur), enregistré sur le compte et retrouvé sur tous
 *   les appareils. L'ancien thème gardé sur le téléphone est envoyé une fois
 *   au serveur, puis oublié localement.
 */

export interface ConvPrefs {
  /** Fond affiché : `preset:<id>`, `color:#hex` ou `url:<adresse>`. null = fond de Saturn. */
  wallpaper?: string | null;
  /** Couleur des messages (« hex1|hex2 », dégradé). Absent = couleur de Saturn. */
  bubble?: string;
  /** La discussion a son propre thème (sinon elle suit le thème par défaut). */
  custom?: boolean;
}

// SecureStore n'accepte que lettres, chiffres, « . », « - » et « _ » dans les clés
const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, '_');
const prefsKey = (me: string, convId: string) => `saturn_convprefs_${safe(me)}_${safe(convId)}`;
const aliasesKey = (me: string) => `saturn_aliases_${safe(me)}`;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await SecureStore.getItemAsync(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown) {
  try {
    if (value == null || (typeof value === 'object' && !Object.keys(value as object).length)) {
      await SecureStore.deleteItemAsync(key);
    } else {
      await SecureStore.setItemAsync(key, JSON.stringify(value));
    }
  } catch {
    /* le réglage reste au moins valable jusqu'à la fermeture de l'appli */
  }
}

interface ConvPrefsState {
  /** Utilisateur connecté dont on a chargé les réglages. */
  me: string | null;
  /** Surnoms : id du contact → surnom. */
  aliases: Record<string, string>;
  /** Réglages par conversation (chargés à la demande). */
  prefs: Record<string, ConvPrefs>;
  load: (me: string) => Promise<void>;
  ensurePrefs: (convId: string) => Promise<void>;
  savePrefs: (convId: string, prefs: ConvPrefs) => Promise<void>;
  saveAlias: (userId: string, alias: string) => Promise<void>;
}

export const useConvPrefsStore = create<ConvPrefsState>((set, get) => ({
  me: null,
  aliases: {},
  prefs: {},

  load: async (me) => {
    if (get().me === me) return;
    set({ me, aliases: {}, prefs: {} });
    const aliases = await readJson<Record<string, string>>(aliasesKey(me), {});
    if (get().me === me) set({ aliases });
  },

  ensurePrefs: async (convId) => {
    const { me, prefs } = get();
    if (!me || prefs[convId]) return;
    const value = await readJson<ConvPrefs>(prefsKey(me, convId), {});
    if (get().me === me) set((s) => ({ prefs: { ...s.prefs, [convId]: value } }));
  },

  savePrefs: async (convId, next) => {
    const me = get().me;
    if (!me) return;
    const clean: ConvPrefs = {};
    if (next.wallpaper) clean.wallpaper = next.wallpaper;
    if (next.bubble) clean.bubble = next.bubble;
    set((s) => ({ prefs: { ...s.prefs, [convId]: clean } }));
    await writeJson(prefsKey(me, convId), clean);
  },

  saveAlias: async (userId, alias) => {
    const me = get().me;
    if (!me) return;
    const aliases = { ...get().aliases };
    if (alias.trim()) aliases[userId] = alias.trim();
    else delete aliases[userId];
    set({ aliases });
    await writeJson(aliasesKey(me), aliases);
  },
}));

/** Thème affiché dans une conversation (le sien, sinon le thème par défaut). */
export function useConvPrefs(convId: string | undefined): ConvPrefs {
  const settings = useChatStore((s) => (convId ? s.conversations.find((c) => c.id === convId)?.mySettings : undefined));
  const hasConv = useChatStore((s) => (convId ? s.conversations.some((c) => c.id === convId) : false));
  const defWallpaper = useSessionStore((s) => s.profile?.chatWallpaper ?? null);
  const defBubble = useSessionStore((s) => s.profile?.chatBubble ?? null);
  const local = useConvPrefsStore((s) => (convId ? s.prefs[convId] : undefined));
  const me = useConvPrefsStore((s) => s.me);

  useEffect(() => {
    if (convId && me && !local) void useConvPrefsStore.getState().ensurePrefs(convId);
  }, [convId, me, local]);

  // Reprise de l'ancien thème local : envoyé au serveur s'il n'en a pas, puis oublié
  useEffect(() => {
    if (!convId || !hasConv || !local || (!local.wallpaper && !local.bubble)) return;
    const store = useConvPrefsStore.getState();
    if (settings?.themeWallpaper || settings?.themeBubble) {
      void store.savePrefs(convId, {});
      return;
    }
    api<ConversationSettings>(`/conversations/${convId}/settings`, {
      method: 'PATCH',
      body: { themeWallpaper: local.wallpaper ?? null, themeBubble: local.bubble ?? null },
    })
      .then((mySettings) => {
        useChatStore.getState().patchConversation(convId, { mySettings });
        void store.savePrefs(convId, {});
      })
      .catch(() => {});
  }, [convId, hasConv, local, settings]);

  return useMemo(() => {
    const t = effectiveTheme(settings, { wallpaper: defWallpaper, bubble: defBubble });
    return { wallpaper: t.wallpaper, bubble: t.bubble ?? undefined, custom: t.custom };
  }, [settings, defWallpaper, defBubble]);
}

/** Surnom local d'un contact, s'il y en a un. */
export function useAlias(userId: string | undefined): string | undefined {
  return useConvPrefsStore((s) => (userId ? s.aliases[userId] : undefined));
}
