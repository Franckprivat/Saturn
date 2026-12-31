import { NativeModules, Vibration } from 'react-native';

/**
 * Son de l'appel (sonnerie, haut-parleur, capteur de proximité) via
 * react-native-incall-manager. Module natif : absent d'Expo Go, donc chaque
 * appel est protégé et ne fait rien s'il manque.
 */
type InCall = typeof import('react-native-incall-manager').default;

let mod: InCall | null | undefined;

function inCall(): InCall | null {
  if (mod !== undefined) return mod;
  mod = null;
  if (!NativeModules.InCallManager) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('react-native-incall-manager').default as InCall;
  } catch {
    mod = null;
  }
  return mod;
}

function safe(fn: (m: InCall) => void) {
  const m = inCall();
  if (!m) return;
  try {
    fn(m);
  } catch {
    /* ignoré : le son n'est pas indispensable à l'appel */
  }
}

const RING_PATTERN = [0, 800, 1200];

export const callAudio = {
  /** Appel entrant : sonnerie du téléphone + vibration. */
  startRinging() {
    // Sans le module natif (Expo Go), on se contente de vibrer
    if (!inCall()) Vibration.vibrate(RING_PATTERN, true);
    safe((m) => m.startRingtone('_DEFAULT_', RING_PATTERN, 'playback', 35));
  },
  stopRinging() {
    Vibration.cancel();
    safe((m) => m.stopRingtone());
  },
  /** Début de l'appel : audio en mode communication. Vidéo → haut-parleur. */
  start(video: boolean) {
    safe((m) => {
      m.start({ media: video ? 'video' : 'audio' });
      m.setKeepScreenOn(true);
      m.setForceSpeakerphoneOn(video);
    });
  },
  setSpeaker(on: boolean) {
    safe((m) => m.setForceSpeakerphoneOn(on));
  },
  stop() {
    Vibration.cancel();
    safe((m) => {
      m.stopRingtone();
      m.setKeepScreenOn(false);
      m.stop();
    });
  },
};
