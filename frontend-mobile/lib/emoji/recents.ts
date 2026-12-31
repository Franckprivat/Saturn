import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { pushRecent } from './fluent';

const KEY = 'saturn_emoji_recents';
let cache: string[] | null = null;

async function read(): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}

async function write(value: string): Promise<void> {
  if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, value);
  else await SecureStore.setItemAsync(KEY, value);
}

/** Émojis récemment utilisés (sélecteur et réactions), gardés sur l'appareil. */
export async function loadRecentEmojis(): Promise<string[]> {
  if (cache) return cache;
  try {
    const list = JSON.parse((await read()) || '[]');
    cache = Array.isArray(list) ? list.filter((e): e is string => typeof e === 'string') : [];
  } catch {
    cache = [];
  }
  return cache;
}

export function addRecentEmoji(emoji: string): string[] {
  cache = pushRecent(cache ?? [], emoji);
  write(JSON.stringify(cache)).catch(() => {});
  return cache;
}
