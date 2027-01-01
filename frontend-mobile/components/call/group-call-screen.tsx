import type { ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { mediaUrl } from '@/lib/media';
import { webrtc } from '@/lib/webrtc';
import type { GroupCall } from '@/store/call';
import { useGroupCallSession, type GroupPeer } from './use-group-call-session';
import type { MediaStream } from 'react-native-webrtc';

/*
 * Écran d'appel de groupe, comme sur le site et l'illustration de l'accueil :
 * fond encre, une vignette par personne sur un fond de couleur différent,
 * grande initiale au centre et boutons ronds.
 */

const INK = '#2B2A27';
const SELF: [string, string] = ['#4A463F', '#35322D'];
/** Mêmes fonds que sur le site (frontend-web/components/GroupCallModal.tsx) */
const TILE_GRADIENTS: [string, string][] = [
  ['#D48E45', '#8A4F17'],
  ['#C8674A', '#7A3322'],
  ['#7FA07A', '#3F5E3C'],
  ['#8E7AB5', '#4B3C70'],
  ['#5F8FB0', '#2E5370'],
  ['#C9A24A', '#7D5F1C'],
  ['#B0697F', '#6A2F42'],
  ['#5FA39A', '#2C5F59'],
];

function tileColors(key: string): [string, string] {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return TILE_GRADIENTS[h % TILE_GRADIENTS.length];
}

const bg = ([a, b]: [string, string]) => ({ backgroundColor: b, backgroundImage: `linear-gradient(135deg, ${a}, ${b})` });

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

const GAP = 10;

export function GroupCallScreen({
  call,
  myId,
  myName,
  myImage,
  onClose,
}: {
  call: GroupCall;
  myId?: string;
  myName?: string;
  myImage?: string | null;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const s = useGroupCallSession(call, myId, onClose);
  const video = s.callType === 'video';
  const kind = video ? 'vidéo' : 'vocal';

  // ── Sonnerie ──
  if (s.phase === 'ringing' || (call.isIncoming && s.phase === 'ended' && !s.localStream)) {
    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={s.decline}>
        <StatusBar style="light" />
        <View style={[styles.root, styles.center, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 }]}>
          <Text style={styles.kicker}>Appel {kind} de groupe</Text>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <View style={styles.halo}>
              <GroupAvatar name={call.groupName} image={call.groupImage} size={132} />
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {call.groupName}
            </Text>
            <Text style={styles.status}>
              {s.phase === 'ended'
                ? s.message || 'Appel terminé'
                : `${call.callerName || 'Quelqu’un'} t’invite à rejoindre l’appel`}
            </Text>
          </View>
          {s.phase === 'ringing' && (
            <View style={styles.row}>
              <RoundButton icon="call" label="Refuser" danger big hangup onPress={s.decline} />
              <RoundButton icon={video ? 'videocam' : 'call'} label="Rejoindre" accept big onPress={s.accept} />
            </View>
          )}
        </View>
      </Modal>
    );
  }

  const count = s.peers.length + 1;
  const status =
    s.phase === 'joining'
      ? 'Connexion…'
      : s.phase === 'waiting'
        ? 'Sonnerie…'
        : s.phase === 'active'
          ? fmt(s.duration)
          : s.message || 'Appel terminé';

  // Taille des vignettes : une colonne à deux, deux colonnes au-delà
  const cols = count <= 2 ? 1 : 2;
  const rows = Math.ceil(count / cols);
  const areaW = width - 32;
  const areaH = height - insets.top - insets.bottom - 80 - 150;
  const tileW = (areaW - GAP * (cols - 1)) / cols;
  const tileH = Math.max(120, Math.min(tileW * 1.25, (areaH - GAP * (rows - 1)) / rows));
  const waiting = s.phase === 'waiting' || (s.phase !== 'active' && !s.peers.length);

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={s.hangUp}>
      <StatusBar style="light" />
      <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
        {/* En-tête */}
        <View style={styles.header}>
          <GroupAvatar name={call.groupName} image={call.groupImage} size={30} />
          <Text style={styles.headerName} numberOfLines={1}>
            {call.groupName}
          </Text>
          <Ionicons name="people-outline" size={14} color="rgba(255,255,255,0.55)" />
          <Text style={styles.headerCount}>{count}</Text>
          <View style={{ flex: 1 }} />
          <Text style={styles.headerStatus}>{status}</Text>
        </View>

        {/* Vignettes */}
        <ScrollView contentContainerStyle={styles.grid} style={{ flex: 1 }}>
          {waiting ? (
            <View style={[styles.bigTile, bg(tileColors(call.conversationId)), { height: Math.min(areaH, 520) }]}>
              <View style={styles.initialRing}>
                <GroupAvatar name={call.groupName} image={call.groupImage} size={112} plain />
              </View>
              <Text style={styles.waitText}>
                {s.phase === 'waiting' ? 'En attente des autres membres…' : status}
              </Text>
              <View style={styles.pip}>
                <Tile
                  self
                  name={myName || 'Moi'}
                  image={myImage}
                  stream={s.localStream}
                  video={video && !s.cameraOff}
                  mirror={s.frontCamera}
                  colors={SELF}
                  compact
                />
              </View>
            </View>
          ) : (
            <>
              <View style={[styles.tile, { width: tileW, height: tileH }]}>
                <Tile
                  self
                  name={myName || 'Moi'}
                  image={myImage}
                  stream={s.localStream}
                  video={video && !s.cameraOff}
                  mirror={s.frontCamera}
                  muted={s.muted}
                  colors={SELF}
                />
              </View>
              {s.peers.map((p) => (
                <View key={p.socketId} style={[styles.tile, { width: tileW, height: tileH }]}>
                  <PeerTile peer={p} video={video} />
                </View>
              ))}
            </>
          )}
        </ScrollView>

        {/* Commandes */}
        <View style={[styles.controls, { paddingBottom: insets.bottom + 20 }]}>
          {s.phase === 'ended' ? (
            <View style={[styles.btn, styles.endedDot]}>
              <Ionicons name="call" size={24} color="rgba(255,255,255,0.5)" style={styles.hangIcon} />
            </View>
          ) : (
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
              <RoundButton icon="call" label="Quitter" danger hangup onPress={s.hangUp} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

function PeerTile({ peer, video }: { peer: GroupPeer; video: boolean }) {
  const hasVideo = video && !!peer.stream?.getVideoTracks().some((t) => t.enabled);
  return (
    <Tile
      name={peer.name}
      image={peer.image}
      stream={peer.stream}
      video={hasVideo}
      colors={tileColors(peer.userId || peer.socketId)}
      connecting={!peer.connected}
    />
  );
}

function Tile({
  name,
  image,
  stream,
  video,
  colors,
  self,
  muted,
  mirror,
  connecting,
  compact,
}: {
  name: string;
  image?: string | null;
  stream: MediaStream | null;
  video: boolean;
  colors: [string, string];
  self?: boolean;
  muted?: boolean;
  mirror?: boolean;
  connecting?: boolean;
  compact?: boolean;
}) {
  const RTCView = webrtc()?.RTCView;
  const src = mediaUrl(image);
  const size = compact ? 48 : 88;
  return (
    <View style={[StyleSheet.absoluteFill, styles.tileInner, bg(colors)]}>
      {video && stream && RTCView ? (
        // Le son des autres est joué automatiquement par react-native-webrtc
        <RTCView
          streamURL={stream.toURL()}
          style={StyleSheet.absoluteFill}
          objectFit="cover"
          mirror={self && mirror}
          zOrder={self ? 1 : 0}
        />
      ) : (
        <View
          style={[
            styles.initial,
            { width: size, height: size, borderRadius: size / 2, borderWidth: compact ? 4 : 8 },
          ]}
        >
          {src ? (
            <Image source={{ uri: src }} style={{ width: size, height: size }} contentFit="cover" />
          ) : (
            <Text style={[styles.initialText, { fontSize: size * 0.42 }]}>{(name || '?').charAt(0).toUpperCase()}</Text>
          )}
        </View>
      )}
      {!compact && (
        <View style={styles.label}>
          {muted && <Ionicons name="mic-off" size={12} color={Colors.white} />}
          <Text style={styles.labelText} numberOfLines={1}>
            {self ? 'Vous' : name}
          </Text>
        </View>
      )}
      {connecting && (
        <View style={styles.connecting}>
          <Text style={styles.connectingText}>Connexion…</Text>
        </View>
      )}
    </View>
  );
}

function GroupAvatar({ name, image, size, plain }: { name: string; image?: string | null; size: number; plain?: boolean }) {
  const src = mediaUrl(image);
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
        plain ? { backgroundColor: 'rgba(255,255,255,0.2)' } : bg(tileColors(name)),
      ]}
    >
      {src ? (
        <Image source={{ uri: src }} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <Text style={[styles.initialText, { fontSize: size * 0.42 }]}>{(name || '?').charAt(0).toUpperCase()}</Text>
      )}
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  active,
  danger,
  accept,
  big,
  hangup,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  active?: boolean;
  danger?: boolean;
  accept?: boolean;
  big?: boolean;
  hangup?: boolean;
}) {
  const size = big ? 68 : 56;
  const color = danger ? Colors.error : accept ? '#22A06B' : active ? Colors.white : 'rgba(255,255,255,0.14)';
  const fg = active && !danger && !accept ? INK : Colors.white;
  return (
    <View style={styles.btnWrap}>
      <Pressable
        onPress={onPress}
        accessibilityLabel={label}
        accessibilityRole="button"
        style={({ pressed }) => [
          { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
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

const styles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: INK },
  center: { alignItems: 'center' },
  kicker: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontFamily: Fonts.semibold,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  halo: { padding: 10, borderRadius: 90, backgroundColor: 'rgba(212,142,69,0.22)', marginBottom: 14 },
  name: { color: Colors.white, fontSize: 26, fontFamily: Fonts.headingBold, textAlign: 'center', paddingHorizontal: 24 },
  status: { color: 'rgba(255,255,255,0.7)', fontSize: 15, fontFamily: Fonts.regular, textAlign: 'center', paddingHorizontal: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, height: 44 },
  headerName: { color: 'rgba(255,255,255,0.9)', fontSize: 15, fontFamily: Fonts.semibold, flexShrink: 1 },
  headerCount: { color: 'rgba(255,255,255,0.55)', fontSize: 13, fontFamily: Fonts.regular, marginLeft: -4 },
  headerStatus: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontFamily: Fonts.semibold, fontVariant: ['tabular-nums'] },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: GAP,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  bigTile: {
    width: '100%',
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  initialRing: { borderRadius: 80, borderWidth: 10, borderColor: 'rgba(255,255,255,0.1)' },
  waitText: { color: 'rgba(255,255,255,0.85)', fontSize: 15, fontFamily: Fonts.regular },
  pip: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 104,
    height: 140,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  tile: { borderRadius: 20, overflow: 'hidden' },
  tileInner: { alignItems: 'center', justifyContent: 'center' },
  initial: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initialText: { color: Colors.white, fontFamily: Fonts.headingBold },
  label: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    maxWidth: '80%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  labelText: { color: Colors.white, fontSize: 12, fontFamily: Fonts.semibold },
  connecting: {
    position: 'absolute',
    right: 10,
    top: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  connectingText: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontFamily: Fonts.regular },
  controls: { alignItems: 'center', paddingTop: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 28 },
  btnWrap: { alignItems: 'center', gap: 8, minWidth: 64 },
  btn: { alignItems: 'center', justifyContent: 'center' },
  btnLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontFamily: Fonts.regular },
  endedDot: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.1)' },
  hangIcon: { transform: [{ rotate: '135deg' }] },
}));
