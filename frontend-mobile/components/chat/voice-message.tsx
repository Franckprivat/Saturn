import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import { Icon } from '@/components/ui/icon';
import { Colors, Fonts } from '@/constants/theme';
import { useConvTheme } from '@/lib/conv-theme';

// Motif de barres déterministe (même calcul que le site : frontend-web/components/VoiceMessage.tsx)
function bars(seed: string, count = 30): number[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    out.push(0.3 + ((h % 1000) / 1000) * 0.7);
  }
  return out;
}

const SPEEDS = [1, 1.5, 2];

// Un seul vocal à la fois : lancer un vocal met le précédent en pause
let activePlayer: AudioPlayer | null = null;

/**
 * Par défaut, iOS coupe le son de l'appli quand l'iPhone est en mode
 * silencieux : le vocal « joue » mais reste muet. On demande la lecture même
 * en silencieux, comme WhatsApp, et par le haut-parleur (pas l'écouteur).
 */
let audioModeReady: Promise<void> | null = null;
export function preparePlayback() {
  audioModeReady ??= setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {
    audioModeReady = null;
  });
  return audioModeReady;
}
/** À appeler après un enregistrement, qui change le mode audio. */
export function resetPlaybackMode() {
  audioModeReady = null;
  return preparePlayback();
}

export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Lecteur de message vocal (façon WhatsApp) : lecture/pause, barres de
 * progression qu'on touche pour avancer, vitesse 1×/1,5×/2×.
 *
 * Les vocaux du site enregistrés par Chrome ou Firefox sont en WebM, que
 * l'iPhone ne sait pas lire dans l'appli : on propose alors de les ouvrir
 * dans le navigateur.
 */
export function VoiceMessage({
  url,
  mine,
  fileType,
  tint,
}: {
  url: string;
  mine: boolean;
  fileType?: string | null;
  /** Couleur de la conversation ; par défaut celle de l'écran. */
  tint?: string;
}) {
  const convAccent = useConvTheme().accent;
  const accent = tint ?? convAccent;
  const player = useAudioPlayer(url, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [width, setWidth] = useState(0);
  const waveform = useMemo(() => bars(url), [url]);
  const finished = useRef(false);

  const unsupported = Platform.OS === 'ios' && /webm|ogg/.test(fileType ?? '');

  useEffect(() => {
    // Fin de lecture : retour au début, comme sur le site
    if (status.didJustFinish && !finished.current) {
      finished.current = true;
      player.pause();
      player.seekTo(0).catch(() => {});
    }
    if (!status.didJustFinish) finished.current = false;
  }, [status.didJustFinish, player]);

  useEffect(
    () => () => {
      if (activePlayer === player) activePlayer = null;
    },
    [player],
  );

  const toggle = async () => {
    if (unsupported) {
      Linking.openURL(url);
      return;
    }
    if (status.playing) {
      player.pause();
      return;
    }
    if (activePlayer && activePlayer !== player) {
      try {
        activePlayer.pause();
      } catch {
        /* lecteur déjà libéré */
      }
    }
    activePlayer = player;
    await preparePlayback();
    player.setPlaybackRate(SPEEDS[speedIdx]);
    player.play();
  };

  const cycleSpeed = () => {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    player.setPlaybackRate(SPEEDS[next]);
  };

  // Les MP4 enregistrés par Chrome n'annoncent pas toujours leur durée : on
  // garde alors la plus longue position atteinte, et on n'affiche que le
  // temps écoulé tant qu'on ne la connaît pas.
  const [learned, setLearned] = useState(0);
  const reported = Number.isFinite(status.duration) && status.duration > 0 ? status.duration : 0;
  const duration = reported || learned;
  useEffect(() => {
    const sub = player.addListener('playbackStatusUpdate', (st) => {
      if (st.didJustFinish && st.currentTime > 0) setLearned((d) => Math.max(d, st.currentTime));
    });
    return () => sub.remove();
  }, [player]);

  const seek = (x: number) => {
    if (!width || !duration) return;
    const ratio = Math.min(1, Math.max(0, x / width));
    player.seekTo(ratio * duration).catch(() => {});
  };

  const progress = duration ? Math.min(1, status.currentTime / duration) : 0;
  const started = status.playing || status.currentTime > 0.05;
  const timeLabel = unsupported
    ? 'Ouvrir dans le navigateur'
    : started
      ? formatDuration(status.currentTime)
      : duration
        ? formatDuration(duration)
        : status.isLoaded
          ? 'Vocal'
          : '· · ·';

  const fg = mine ? Colors.white : accent;
  const dim = mine ? 'rgba(255,255,255,0.45)' : Colors.faint;
  const sub = mine ? 'rgba(255,255,255,0.8)' : Colors.muted;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={toggle}
        style={[styles.play, { backgroundColor: mine ? 'rgba(255,255,255,0.22)' : accent }]}
        accessibilityRole="button"
        accessibilityLabel={unsupported ? 'Ouvrir le vocal' : status.playing ? 'Pause' : 'Écouter le vocal'}
        hitSlop={6}
      >
        <Icon
          name={unsupported ? 'open-outline' : status.playing ? 'pause' : 'play'}
          size={20}
          color={Colors.white}
          style={!status.playing && !unsupported ? { marginLeft: 2 } : undefined}
        />
      </Pressable>

      <View style={{ flex: 1 }}>
        <Pressable
          style={styles.wave}
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
          onPress={(e) => seek(e.nativeEvent.locationX)}
          disabled={unsupported}
          accessibilityLabel="Avancer dans le vocal"
        >
          {waveform.map((h, i) => {
            const filled = i / waveform.length < progress;
            return (
              <View
                key={i}
                style={[
                  styles.bar,
                  { height: `${h * 100}%`, backgroundColor: filled ? fg : dim, opacity: filled ? 1 : 0.6 },
                ]}
              />
            );
          })}
        </Pressable>
        <View style={styles.under}>
          <View style={styles.timeRow}>
            <Icon name="mic" size={11} color={sub} />
            <Text style={[styles.time, { color: sub }]}>{timeLabel}</Text>
          </View>
          {!unsupported && (
            <Pressable
              onPress={cycleSpeed}
              hitSlop={8}
              style={[styles.speed, { backgroundColor: mine ? 'rgba(255,255,255,0.22)' : Colors.hover }]}
              accessibilityLabel="Vitesse de lecture"
            >
              <Text style={[styles.speedText, { color: mine ? Colors.white : Colors.muted }]}>
                {String(SPEEDS[speedIdx]).replace('.', ',')}×
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, width: 230, paddingVertical: 4 },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 28 },
  bar: { flex: 1, minWidth: 2, borderRadius: 2 },
  under: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  time: { fontSize: 11, fontFamily: Fonts.regular, fontVariant: ['tabular-nums'] },
  speed: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 },
  speedText: { fontSize: 11, fontFamily: Fonts.bold },
});
