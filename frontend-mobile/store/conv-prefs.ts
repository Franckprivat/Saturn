import { useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

/**
 * Réglages LOCAUX d'une conversation (comme le panneau « Infos du contact »
 * du site) : surnom du contact, couleur et fond de la discussion.
 *
 * Ils restent sur ce téléphone et n'affectent jamais l'autre personne.
 */

export interface ConvPrefs {
  /** Fond de cette conversation : `preset:<id>` ou `url:<adresse>`. Absent = fond du profil. */
  wallpaper?: string | null;
  /** Couleur de la conversation (« hex1|hex2 », dégradé). Absent = couleur de Saturn. */
  bubble?: string;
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

const NO_PREFS: ConvPrefs = {};

/** Réglages d'une conversation (charge depuis le téléphone au premier appel). */
export function useConvPrefs(convId: string | undefined): ConvPrefs {
  const prefs = useConvPrefsStore((s) => (convId ? s.prefs[convId] : undefined));
  const me = useConvPrefsStore((s) => s.me);
  useEffect(() => {
    if (convId && me && !prefs) void useConvPrefsStore.getState().ensurePrefs(convId);
  }, [convId, me, prefs]);
  return prefs ?? NO_PREFS;
}

/** Surnom local d'un contact, s'il y en a un. */
export function useAlias(userId: string | undefined): string | undefined {
  return useConvPrefsStore((s) => (userId ? s.aliases[userId] : undefined));
}
