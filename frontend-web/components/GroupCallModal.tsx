'use client';

import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { MicIcon, MicOffIcon, PhoneIcon, PhoneOffIcon, VideoIcon, VideoOffIcon, UsersIcon } from '@/components/Icons';
import { IconSwap } from '@/components/IconSwap';
import { mediaUrl } from '@/lib/media';
import { useGroupCall, type GroupPeer } from '@/hooks/useGroupCall';
import type { GroupCall } from '@/store/callStore';

/*
 * Écran d'appel de groupe, dans le style de l'illustration d'appel de l'accueil :
 * panneau sombre, une vignette par personne sur un fond de couleur différent,
 * grande initiale au centre et boutons ronds.
 */

const PANEL = '#2B2A27';
const SELF_BG = 'linear-gradient(135deg,#4A463F,#35322D)';
/** Fonds des vignettes : chaque personne garde la même couleur d'un appel à l'autre */
export const TILE_GRADIENTS = [
  ['#D48E45', '#8A4F17'], // ambre
  ['#C8674A', '#7A3322'], // terre cuite
  ['#7FA07A', '#3F5E3C'], // sauge
  ['#8E7AB5', '#4B3C70'], // prune
  ['#5F8FB0', '#2E5370'], // bleu ardoise
  ['#C9A24A', '#7D5F1C'], // ocre
  ['#B0697F', '#6A2F42'], // vieux rose
  ['#5FA39A', '#2C5F59'], // sarcelle
] as const;

export function tileGradient(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const [a, b] = TILE_GRADIENTS[h % TILE_GRADIENTS.length];
  return `linear-gradient(135deg,${a},${b})`;
}

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Colonnes de la grille selon le nombre de personnes (la dernière ligne est centrée). */
function columns(n: number, narrow: boolean) {
  if (n <= 1) return 1;
  if (narrow) return n <= 2 ? 1 : 2;
  if (n <= 4) return 2;
  return 3;
}
const GAP = 12;
const tileWidth = (cols: number) => `calc((100% - ${GAP * (cols - 1)}px) / ${cols})`;

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return narrow;
}

interface Props {
  socket: Socket | null;
  call: GroupCall;
  myId?: string;
  myName?: string;
  myImage?: string | null;
  onClose: () => void;
}

export function GroupCallModal({ socket, call, myId, myName, myImage, onClose }: Props) {
  const s = useGroupCall(socket, call, myId, onClose);
  const video = s.callType === 'video';
  const kind = video ? 'vidéo' : 'vocal';
  const narrow = useNarrow();

  // ── Sonnerie : invitation à rejoindre ──
  if (s.phase === 'ringing' || (call.isIncoming && s.phase === 'ended' && !s.peers.length && !s.localStream)) {
    return (
      <Overlay>
        <div className="rounded-[1.75rem] overflow-hidden shadow-2xl p-7 flex flex-col items-center text-center"
          style={{ width: 'min(92vw, 380px)', background: PANEL }}>
          <p className="text-white/60 text-xs font-semibold uppercase tracking-wider">Appel {kind} de groupe</p>
          <div className="mt-6 mb-5 relative flex items-center justify-center">
            {s.phase === 'ringing' && (
              <>
                <span className="absolute w-36 h-36 rounded-full sat-soft-ping" style={{ background: 'rgba(212,142,69,0.25)', animationDuration: '1.6s' }} />
                <span className="absolute w-32 h-32 rounded-full sat-soft-ping" style={{ background: 'rgba(212,142,69,0.2)', animationDuration: '1.6s', animationDelay: '0.4s' }} />
              </>
            )}
            <GroupAvatar name={call.groupName} image={call.groupImage} size={112} />
          </div>
          <p className="text-white text-xl font-bold truncate max-w-full">{call.groupName}</p>
          <p className="text-white/65 text-sm mt-1">
            {s.phase === 'ended' ? (s.message || 'Appel terminé') : `${call.callerName || 'Quelqu’un'} t’invite à rejoindre l’appel`}
          </p>
          {s.phase === 'ringing' && (
            <div className="mt-7 flex gap-10">
              <RoundButton label="Refuser" danger onClick={s.decline}><PhoneOffIcon size={24} /></RoundButton>
              <RoundButton label="Rejoindre" accept onClick={s.accept}>{video ? <VideoIcon size={24} /> : <PhoneIcon size={24} />}</RoundButton>
            </div>
          )}
        </div>
      </Overlay>
    );
  }

  const status =
    s.phase === 'joining' ? 'Connexion…'
    : s.phase === 'waiting' ? 'Sonnerie…'
    : s.phase === 'active' ? fmt(s.duration)
    : (s.message || 'Appel terminé');
  const count = s.peers.length + 1;

  return (
    <Overlay>
      <div className="rounded-[1.75rem] overflow-hidden shadow-2xl p-4 sm:p-6 flex flex-col max-h-[94dvh]"
        style={{ width: video ? 'min(94vw, 920px)' : 'min(94vw, 620px)', background: PANEL }}>
        {/* En-tête : groupe, nombre de personnes, durée */}
        <div className="flex items-center justify-between gap-3 text-white/85 text-sm font-semibold px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <GroupAvatar name={call.groupName} image={call.groupImage} size={28} />
            <span className="truncate">{call.groupName}</span>
            <span className="flex items-center gap-1 text-white/55 text-xs font-medium flex-shrink-0">
              <UsersIcon size={13} /> {count}
            </span>
          </div>
          <span className="tabular-nums flex-shrink-0">{status}</span>
        </div>

        {/* Vignettes */}
        <div className="mt-4 flex-1 min-h-0 overflow-y-auto">
          {s.phase === 'waiting' || (s.phase !== 'active' && !s.peers.length) ? (
            <div className="relative rounded-2xl aspect-[4/3] sm:aspect-video flex flex-col items-center justify-center gap-4"
              style={{ background: tileGradient(call.conversationId) }}>
              <div className="relative flex items-center justify-center">
                {s.phase === 'waiting' && <span className="absolute w-36 h-36 rounded-full sat-soft-ping" style={{ background: 'rgba(255,255,255,0.12)', animationDuration: '1.8s' }} />}
                <GroupAvatar name={call.groupName} image={call.groupImage} size={112} ring />
              </div>
              <p className="text-white/85 text-sm font-medium px-4 text-center">
                {s.phase === 'waiting' ? 'En attente des autres membres…' : status}
              </p>
              <div className="absolute right-3 bottom-3 w-[26%] max-w-[180px] aspect-[3/4] rounded-xl overflow-hidden border-2 border-white/20">
                <Tile self name={myName || 'Moi'} image={myImage} stream={s.localStream} video={video && !s.cameraOff} muted={s.muted} gradient={SELF_BG} compact />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center" style={{ gap: GAP }}>
              <div className="aspect-[4/3] sm:aspect-video rounded-2xl overflow-hidden" style={{ width: tileWidth(columns(count, narrow)) }}>
                <Tile self name={myName || 'Moi'} image={myImage} stream={s.localStream} video={video && !s.cameraOff} muted={s.muted} gradient={SELF_BG} />
              </div>
              {s.peers.map((p) => (
                <div key={p.socketId} className="aspect-[4/3] sm:aspect-video rounded-2xl overflow-hidden" style={{ width: tileWidth(columns(count, narrow)) }}>
                  <PeerTile peer={p} video={video} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Boutons */}
        <div className="mt-5 flex justify-center gap-4">
          {s.phase === 'ended' ? (
            <span className="w-12 h-12 rounded-full bg-white/10 text-white/50 flex items-center justify-center"><PhoneOffIcon size={20} /></span>
          ) : (
            <>
              <CtrlButton label={s.muted ? 'Réactiver le micro' : 'Couper le micro'} active={s.muted} onClick={s.toggleMute}>
                <IconSwap active={s.muted} on={<MicOffIcon size={20} />} off={<MicIcon size={20} />} />
              </CtrlButton>
              {video && (
                <CtrlButton label={s.cameraOff ? 'Activer la caméra' : 'Couper la caméra'} active={s.cameraOff} onClick={s.toggleCamera}>
                  <IconSwap active={s.cameraOff} on={<VideoOffIcon size={20} />} off={<VideoIcon size={20} />} />
                </CtrlButton>
              )}
              <button aria-label="Quitter l’appel" title="Quitter l’appel" onClick={s.hangUp}
                className="w-12 h-12 rounded-full bg-[#EF4444] text-white flex items-center justify-center transition hover:brightness-110">
                <PhoneIcon size={20} className="rotate-[135deg]" />
              </button>
            </>
          )}
        </div>
      </div>
    </Overlay>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-3"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(10px)' }}>
      {children}
    </div>
  );
}

function PeerTile({ peer, video }: { peer: GroupPeer; video: boolean }) {
  const hasVideo = video && !!peer.stream?.getVideoTracks().some((t) => t.enabled && t.readyState === 'live');
  return (
    <Tile name={peer.name} image={peer.image} stream={peer.stream} video={hasVideo}
      gradient={tileGradient(peer.userId || peer.socketId)} connecting={!peer.connected} />
  );
}

function Tile({ name, image, stream, video, gradient, self, muted, connecting, compact }: {
  name: string; image?: string | null; stream: MediaStream | null; video: boolean; gradient: string;
  self?: boolean; muted?: boolean; connecting?: boolean; compact?: boolean;
}) {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = mediaRef.current;
    if (el && el.srcObject !== stream) {
      el.srcObject = stream;
      el.play?.().catch(() => {});
    }
  }, [stream, video]);
  const initial = (name || '?').charAt(0).toUpperCase();

  return (
    <div className="relative w-full h-full flex items-center justify-center" style={{ background: gradient }}>
      {video ? (
        <video ref={(el) => { mediaRef.current = el; }} autoPlay playsInline muted={self}
          className="absolute inset-0 w-full h-full object-cover" style={self ? { transform: 'scaleX(-1)' } : undefined} />
      ) : (
        <>
          {/* Le son des autres passe par un élément audio caché */}
          {!self && <audio ref={(el) => { mediaRef.current = el; }} autoPlay />}
          <div className={`${compact ? 'w-12 h-12 text-xl ring-4' : 'w-20 h-20 sm:w-24 sm:h-24 text-3xl sm:text-4xl ring-8'} rounded-full bg-white/20 ring-white/10 flex items-center justify-center font-display font-semibold text-white overflow-hidden`}>
            {image ? <img src={mediaUrl(image)} alt="" className="w-full h-full object-cover" /> : initial}
          </div>
        </>
      )}
      {!compact && (
        <span className="absolute left-2.5 bottom-2.5 max-w-[80%] px-2.5 py-1 rounded-full bg-black/35 text-white text-xs font-semibold flex items-center gap-1.5">
          {muted && <MicOffIcon size={12} />}
          <span className="truncate">{self ? 'Vous' : name}</span>
        </span>
      )}
      {connecting && (
        <span className="absolute right-2.5 top-2.5 px-2 py-0.5 rounded-full bg-black/35 text-white/80 text-[11px]">Connexion…</span>
      )}
    </div>
  );
}

function GroupAvatar({ name, image, size, ring }: { name: string; image?: string | null; size: number; ring?: boolean }) {
  return (
    <div className={`relative rounded-full overflow-hidden flex items-center justify-center font-display font-semibold text-white flex-shrink-0 ${ring ? 'bg-white/20 ring-8 ring-white/10' : ''}`}
      style={{ width: size, height: size, fontSize: size * 0.4, background: ring ? undefined : tileGradient(name) }}>
      {image ? <img src={mediaUrl(image)} alt="" className="w-full h-full object-cover" /> : (name || '?').charAt(0).toUpperCase()}
    </div>
  );
}

function CtrlButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className={`w-12 h-12 rounded-full flex items-center justify-center transition ${active ? 'bg-white text-[#2B2A27]' : 'bg-white/10 text-white hover:bg-white/15'}`}>
      {children}
    </button>
  );
}

function RoundButton({ label, danger, accept, onClick, children }: { label: string; danger?: boolean; accept?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button aria-label={label} onClick={onClick}
        className="w-16 h-16 rounded-full flex items-center justify-center text-white transition hover:brightness-110"
        style={{ background: danger ? '#EF4444' : accept ? '#22A06B' : 'rgba(255,255,255,0.1)' }}>
        {children}
      </button>
      <span className="text-xs font-medium text-white/70">{label}</span>
    </div>
  );
}
