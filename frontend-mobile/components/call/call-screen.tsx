import type { ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Avatar } from '@/components/ui/avatar';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { webrtc } from '@/lib/webrtc';
import type { ActiveCall } from '@/store/call';
import { useCallSession, type CallQuality } from '@/hooks/use-call-session';

/** Fond de l'écran d'appel : encre chaude de Saturn, comme le texte du site. */
const INK = '#2B2A27';

function formatDuration(s: number) {
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function QualityBars({ quality }: { quality: CallQuality | null }) {
  if (!quality) return null;
  const level = { poor: 1, medium: 2, good: 3 }[quality];
  const color = { poor: Colors.error, medium: Colors.primary, good: Colors.success }[quality];
  const label = quality === 'good' ? 'Bonne connexion' : quality === 'medium' ? 'Connexion moyenne' : 'Connexion faible';
  return (
    <View style={styles.bars} accessibilityLabel={label}>
      {[1, 2, 3].map((l) => (
        <View
          key={l}
          style={{ width: 3, height: 4 + l * 3, borderRadius: 1, backgroundColor: l <= level ? color : 'rgba(255,255,255,0.3)' }}
        />
      ))}
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  active,
  danger,
  accent,
  big,
  hangup,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  active?: boolean;
  danger?: boolean;
  accent?: boolean;
  big?: boolean;
  /** Combiné renversé (raccrocher / refuser) */
  hangup?: boolean;
}) {
  const size = big ? 68 : 56;
  const bg = danger ? Colors.error : accent ? Colors.primary : active ? Colors.white : 'rgba(255,255,255,0.16)';
  const fg = active && !danger && !accent ? INK : Colors.white;
  return (
    <View style={styles.btnWrap}>
      <Pressable
        onPress={onPress}
        accessibilityLabel={label}
        accessibilityRole="button"
        style={({ pressed }) => [
          { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
          styles.btn,
          pressed && { opacity: 0.75, transform: [{ scale: 0.95 }] },
        ]}
      >
        <Ionicons name={icon} size={big ? 30 : 24} color={fg} style={hangup && styles.hangIcon} />
      </Pressable>
      <Text style={styles.btnLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Écran d'appel plein écran (audio ou vidéo), façon WhatsApp, aux couleurs de Saturn. */
export function CallScreen({ call, onClose }: { call: ActiveCall; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const s = useCallSession(call, onClose);
  const RTCView = webrtc()?.RTCView;
  const video = call.callType === 'video';
  const live = s.status === 'active' || s.status === 'reconnecting';
  const showRemoteVideo = video && live && !!s.remoteStream && !!RTCView;
  const showLocalVideo = video && !!s.localStream && !s.cameraOff && !!RTCView;

  const statusLabel = s.error
    ? s.error
    : s.status === 'ringing'
      ? call.isIncoming
        ? video
          ? 'Appel vidéo entrant…'
          : 'Appel audio entrant…'
        : 'Sonnerie…'
      : s.status === 'connecting'
        ? 'Connexion…'
        : s.status === 'reconnecting'
          ? 'Reconnexion…'
          : s.status === 'active'
            ? formatDuration(s.duration)
            : 'Appel terminé';

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={s.hangUp}>
      <StatusBar style="light" />
      <View style={styles.root}>
        {showRemoteVideo && s.remoteStream && RTCView ? (
          <RTCView streamURL={s.remoteStream.toURL()} style={StyleSheet.absoluteFill} objectFit="cover" zOrder={0} />
        ) : null}

        {/* Nom et état : au centre en audio, en haut en vidéo */}
        <View
          style={[
            showRemoteVideo ? styles.topInfo : styles.centerInfo,
            { paddingTop: insets.top + (showRemoteVideo ? 12 : 72) },
          ]}
          pointerEvents="none"
        >
          {!showRemoteVideo && (
            <View style={styles.avatarRing}>
              <Avatar name={call.peerName} image={call.peerImage} size={128} />
            </View>
          )}
          <Text style={[styles.name, showRemoteVideo && styles.shadow]} numberOfLines={1}>
            {call.peerName || 'Appel'}
          </Text>
          <View style={styles.statusRow}>
            <Text style={[styles.status, s.error && { color: '#FCA5A5' }, showRemoteVideo && styles.shadow]}>
              {statusLabel}
            </Text>
            {live && <QualityBars quality={s.quality} />}
          </View>
          {!video && !s.error && s.status !== 'ended' && (
            <View style={styles.badge}>
              <Ionicons name="lock-closed" size={11} color="rgba(255,255,255,0.7)" />
              <Text style={styles.badgeText}>Appel direct entre vos deux appareils</Text>
            </View>
          )}
        </View>

        {/* Aperçu de sa propre caméra (vue selfie) */}
        {showLocalVideo && s.localStream && RTCView ? (
          <View style={[styles.pip, { top: insets.top + 12 }, !showRemoteVideo && styles.pipLarge]}>
            <RTCView
              streamURL={s.localStream.toURL()}
              style={StyleSheet.absoluteFill}
              objectFit="cover"
              mirror={s.frontCamera}
              zOrder={1}
            />
          </View>
        ) : null}

        {/* Commandes */}
        <View style={[styles.controls, { paddingBottom: insets.bottom + 28 }]}>
          {s.status === 'ringing' && call.isIncoming ? (
            <View style={styles.row}>
              <RoundButton icon="call" label="Refuser" danger big hangup onPress={s.reject} />
              <RoundButton icon={video ? 'videocam' : 'call'} label="Répondre" accent big onPress={s.accept} />
            </View>
          ) : s.status === 'ended' ? (
            <View style={styles.row}>
              <View style={[styles.btn, styles.endedDot]}>
                <Ionicons name="call" size={24} color="rgba(255,255,255,0.5)" style={styles.hangIcon} />
              </View>
            </View>
          ) : (
            <View style={styles.panel}>
              <View style={styles.row}>
                {video ? (
                  <>
                    <RoundButton icon="camera-reverse-outline" label="Retourner" onPress={s.flipCamera} />
                    <RoundButton
                      icon={s.cameraOff ? 'videocam-off' : 'videocam-outline'}
                      label={s.cameraOff ? 'Caméra off' : 'Caméra'}
                      active={s.cameraOff}
                      onPress={s.toggleCamera}
                    />
                  </>
                ) : (
                  <RoundButton
                    icon={s.speaker ? 'volume-high' : 'volume-medium-outline'}
                    label="Haut-parleur"
                    active={s.speaker}
                    onPress={s.toggleSpeaker}
                  />
                )}
                <RoundButton
                  icon={s.muted ? 'mic-off' : 'mic-outline'}
                  label={s.muted ? 'Muet' : 'Micro'}
                  active={s.muted}
                  onPress={s.toggleMute}
                />
                <RoundButton icon="call" label="Raccrocher" danger hangup onPress={s.hangUp} />
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: INK },
  centerInfo: { alignItems: 'center', paddingHorizontal: 24, gap: 6 },
  topInfo: { alignItems: 'center', paddingHorizontal: 24, gap: 2 },
  avatarRing: {
    padding: 6,
    borderRadius: 80,
    backgroundColor: 'rgba(171, 79, 49, 0.25)',
    marginBottom: 18,
  },
  name: { color: Colors.white, fontSize: 28, fontFamily: Fonts.headingBold, textAlign: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { color: 'rgba(255,255,255,0.75)', fontSize: 16, fontFamily: Fonts.regular, fontVariant: ['tabular-nums'], textAlign: 'center' },
  shadow: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  badgeText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontFamily: Fonts.regular },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  pip: {
    position: 'absolute',
    right: 16,
    width: 108,
    height: 152,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: '#3A3833',
  },
  pipLarge: { width: 120, height: 170 },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  panel: {
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 32,
    backgroundColor: 'rgba(43, 42, 39, 0.72)',
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 28 },
  btnWrap: { alignItems: 'center', gap: 8, minWidth: 64 },
  btn: { alignItems: 'center', justifyContent: 'center' },
  btnLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontFamily: Fonts.regular },
  endedDot: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.1)' },
  hangIcon: { transform: [{ rotate: '135deg' }] },
}));
