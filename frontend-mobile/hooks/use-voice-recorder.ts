import { useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';

/**
 * AAC dans un conteneur MPEG-4 (.m4a) sur iPhone comme sur Android : le
 * serveur l'accepte (audio/mp4) et tous les navigateurs savent le lire.
 * Mono à 64 kb/s : largement assez pour la voix, quatre fois plus léger que
 * le préréglage « haute qualité » d'origine.
 */
const VOICE_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
};

/** En dessous, on considère que c'est un appui par erreur. */
const MIN_SECONDS = 1;
/** Limite d'un vocal (le serveur plafonne les fichiers à 50 Mo, soit bien plus). */
const MAX_SECONDS = 15 * 60;

/**
 * Enregistrement d'un message vocal. `onRecorded` reçoit le fichier prêt à
 * envoyer, sauf si l'enregistrement a été annulé ou est trop court.
 */
export function useVoiceRecorder(onRecorded: (file: { uri: string; seconds: number }) => void) {
  const recorder = useAudioRecorder(VOICE_OPTIONS);
  const state = useAudioRecorderState(recorder, 250);
  const [recording, setRecording] = useState(false);
  const busy = useRef(false);
  const callback = useRef(onRecorded);
  useEffect(() => {
    callback.current = onRecorded;
  });

  const start = async () => {
    if (busy.current || recording) return;
    busy.current = true;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Micro',
          'Autorise l\'accès au micro dans les réglages pour enregistrer un message vocal.',
          perm.canAskAgain
            ? [{ text: 'OK' }]
            : [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Réglages', onPress: () => Linking.openSettings() },
              ],
        );
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (e) {
      Alert.alert('Enregistrement impossible', (e as Error).message);
    } finally {
      busy.current = false;
    }
  };

  /** Arrête l'enregistrement ; `send` à false l'annule. */
  const finish = async (send: boolean) => {
    if (busy.current || !recording) return;
    busy.current = true;
    const seconds = (state.durationMillis ?? 0) / 1000;
    try {
      await recorder.stop();
    } catch {
      /* déjà arrêté */
    }
    // Sinon, sur iPhone, la lecture des vocaux passe par l'écouteur du haut
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    setRecording(false);
    busy.current = false;
    const uri = recorder.uri;
    if (!send || !uri) return;
    if (seconds < MIN_SECONDS) {
      Alert.alert('Message vocal trop court', 'Appuie sur le micro, parle, puis appuie sur envoyer.');
      return;
    }
    callback.current({ uri, seconds });
  };

  // Limite atteinte : on envoie ce qui a été enregistré
  const seconds = Math.floor((state.durationMillis ?? 0) / 1000);
  useEffect(() => {
    if (recording && seconds >= MAX_SECONDS) finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording, seconds]);

  // Écran quitté pendant l'enregistrement : on annule
  useEffect(
    () => () => {
      if (recorder.isRecording) {
        recorder.stop().catch(() => {});
        setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      }
    },
    [recorder],
  );

  return { recording, seconds, start, finish };
}
