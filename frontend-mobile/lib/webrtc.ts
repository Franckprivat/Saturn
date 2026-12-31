import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { api } from './api';

/**
 * Accès à react-native-webrtc, chargé à la demande.
 *
 * Le module est natif : il n'existe ni dans Expo Go ni dans la version web de
 * l'app. On ne le charge donc que dans une version installée (development build
 * ou build EAS). Ailleurs, `callsAvailable()` renvoie false et le reste de
 * l'app fonctionne normalement.
 */
type WebRTCModule = typeof import('react-native-webrtc');

let mod: WebRTCModule | null | undefined;

export function webrtc(): WebRTCModule | null {
  if (mod !== undefined) return mod;
  mod = null;
  if (Platform.OS === 'web') return mod;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return mod; // Expo Go
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('react-native-webrtc') as WebRTCModule;
  } catch {
    mod = null;
  }
  return mod;
}

export function callsAvailable(): boolean {
  return webrtc() !== null;
}

/** Pourquoi les appels ne sont pas disponibles ici (message pour l'utilisateur). */
export function callsUnavailableReason(): string {
  if (Platform.OS === 'web') return 'Pour appeler depuis un ordinateur, utilise le site Saturn.';
  return "Les appels ne fonctionnent pas dans Expo Go. Installe la version de développement de Saturn pour appeler (voir le README de l'app mobile).";
}

// ── Serveurs ICE (STUN + TURN éventuel), comme sur le site ──

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

const FALLBACK: IceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

let cached: { servers: IceServer[]; at: number } | null = null;
const MAX_AGE = 60 * 60 * 1000; // 1 h (les identifiants TURN durent 24 h)

export async function getIceServers(): Promise<IceServer[]> {
  if (cached && Date.now() - cached.at < MAX_AGE) return cached.servers;
  try {
    const res = await api<{ iceServers: IceServer[] }>('/calls/ice-servers');
    if (Array.isArray(res?.iceServers) && res.iceServers.length) {
      cached = { servers: res.iceServers, at: Date.now() };
      return cached.servers;
    }
  } catch {
    /* STUN public en secours */
  }
  return FALLBACK;
}
