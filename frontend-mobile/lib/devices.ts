import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { authClient } from '@/lib/auth-client';

export interface DeviceSession {
  id: string;
  token: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  current: boolean;
}

/** Sessions de connexion du compte (better-auth), la session de ce téléphone en premier. */
export function useDeviceSessions() {
  const [sessions, setSessions] = useState<DeviceSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [list, current] = await Promise.all([authClient.listSessions(), authClient.getSession()]);
    if (list.error) {
      setError(list.error.message || 'Impossible de charger les appareils.');
      return;
    }
    setError(null);
    const currentToken = current.data?.session.token;
    const rows = (list.data ?? []).map((s) => ({ ...s, current: s.token === currentToken }) as DeviceSession);
    rows.sort((a, b) => Number(b.current) - Number(a.current) || +new Date(b.updatedAt) - +new Date(a.updatedAt));
    setSessions(rows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh().catch(() => setError('Impossible de charger les appareils.'));
    }, [refresh]),
  );

  return { sessions, error, refresh };
}

/** Nom lisible d'un appareil d'après son user-agent. */
export function deviceName(ua?: string | null): { label: string; icon: 'phone-portrait-outline' | 'laptop-outline' | 'globe-outline' } {
  const s = ua || '';
  const browser = /Edg\//.test(s) ? 'Edge' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : null;
  if (/iPhone|iPad/.test(s)) return { label: browser ? `${browser} sur iPhone` : 'Appli Saturn sur iPhone', icon: 'phone-portrait-outline' };
  if (/Android/.test(s)) return { label: browser ? `${browser} sur Android` : 'Appli Saturn sur Android', icon: 'phone-portrait-outline' };
  if (/Darwin|CFNetwork/.test(s)) return { label: 'Appli Saturn sur iPhone', icon: 'phone-portrait-outline' };
  if (/okhttp/i.test(s)) return { label: 'Appli Saturn sur Android', icon: 'phone-portrait-outline' };
  if (/Macintosh/.test(s)) return { label: `${browser ?? 'Navigateur'} sur Mac`, icon: 'laptop-outline' };
  if (/Windows/.test(s)) return { label: `${browser ?? 'Navigateur'} sur Windows`, icon: 'laptop-outline' };
  if (/Linux/.test(s)) return { label: `${browser ?? 'Navigateur'} sur Linux`, icon: 'laptop-outline' };
  return { label: 'Appareil inconnu', icon: 'globe-outline' };
}
