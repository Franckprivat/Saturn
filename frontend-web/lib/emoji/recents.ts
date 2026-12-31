import { pushRecent } from './fluent';

const KEY = 'saturn_emoji_recents';

/** Émojis récemment utilisés (sélecteur et réactions), gardés dans le navigateur. */
export function getRecentEmojis(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((e) => typeof e === 'string') : [];
  } catch {
    return [];
  }
}

export function addRecentEmoji(emoji: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(KEY, JSON.stringify(pushRecent(getRecentEmojis(), emoji)));
  } catch { /* stockage plein ou bloqué : tant pis */ }
}
