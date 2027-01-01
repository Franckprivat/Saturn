import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaStream, RTCPeerConnection } from 'react-native-webrtc';
import { api } from '@/lib/api';
import { callAudio } from '@/lib/call-audio';
import { getSocket } from '@/lib/socket';
import { getIceServers, webrtc } from '@/lib/webrtc';
import type { CallType, GroupCall } from '@/store/call';

/**
 * Appel de groupe en maillage WebRTC, aligné sur le site
 * (frontend-web/hooks/useGroupCall.ts) : mêmes évènements group_call_*, donc
 * téléphones et navigateurs se retrouvent dans le même appel.
 *  - group_call_start / group_call_join → la liste des présents ;
 *  - le nouvel arrivant envoie une offre à chacun ;
 *  - group_call_signal porte offres, réponses et candidats vers un socket précis.
 */

const RING_TIMEOUT = 35000;
const ALONE_TIMEOUT = 45000;
const RECONNECT_TIMEOUT = 15000;

export type GroupCallPhase = 'ringing' | 'joining' | 'waiting' | 'active' | 'ended';

export interface GroupPeerInfo {
  socketId: string;
  userId: string;
  name: string;
  image: string | null;
}

export interface GroupPeer extends GroupPeerInfo {
  stream: MediaStream | null;
  connected: boolean;
}

type Sdp = { type: string; sdp: string };
type Candidate = { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
type Signal = { description?: Sdp; candidate?: Candidate };
type JoinAck = { ok: boolean; error?: string; callType?: CallType; peers?: GroupPeerInfo[] };

interface PeerConn {
  info: GroupPeerInfo;
  pc: RTCPeerConnection;
  initiator: boolean;
  pending: Candidate[];
  restarting: boolean;
  reconnectTimer?: ReturnType<typeof setTimeout>;
}

export function useGroupCallSession(call: GroupCall, myId: string | undefined, onClose: () => void) {
  const { conversationId, isIncoming } = call;
  const [phase, setPhase] = useState<GroupCallPhase>(isIncoming ? 'ringing' : 'joining');
  const [callType, setCallType] = useState<CallType>(call.callType);
  const [peers, setPeers] = useState<GroupPeer[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [speaker, setSpeakerState] = useState(true);
  const [frontCamera, setFrontCamera] = useState(true);
  const [duration, setDuration] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  const conns = useRef(new Map<string, PeerConn>());
  const localRef = useRef<MediaStream | null>(null);
  const iceRef = useRef<Awaited<ReturnType<typeof getIceServers>> | null>(null);
  const closedRef = useRef(false);
  const joinedRef = useRef(false);
  const joiningRef = useRef(!isIncoming);
  const everConnectedRef = useRef(false);
  const durationRef = useRef(0);
  const timers = useRef<{
    duration?: ReturnType<typeof setInterval>;
    ring?: ReturnType<typeof setTimeout>;
    alone?: ReturnType<typeof setTimeout>;
  }>({});

  const emit = useCallback(
    (event: string, payload: Record<string, unknown> = {}, ack?: (res: JoinAck) => void) => {
      const socket = getSocket();
      if (!socket) return false;
      if (ack) socket.emit(event, { conversationId, ...payload }, ack);
      else socket.emit(event, { conversationId, ...payload });
      return true;
    },
    [conversationId],
  );

  const updatePeer = useCallback((socketId: string, patch: Partial<GroupPeer> | null, info?: GroupPeerInfo) => {
    setPeers((list) => {
      if (patch === null) return list.filter((p) => p.socketId !== socketId);
      const i = list.findIndex((p) => p.socketId === socketId);
      if (i === -1) return info ? [...list, { ...info, stream: null, connected: false, ...patch }] : list;
      const next = list.slice();
      next[i] = { ...next[i], ...patch };
      return next;
    });
  }, []);

  const log = useCallback(() => {
    const answered = everConnectedRef.current;
    api('/calls', {
      method: 'POST',
      body: {
        type: callType,
        direction: isIncoming ? 'incoming' : 'outgoing',
        status: answered ? 'answered' : 'missed',
        duration: answered ? durationRef.current : undefined,
        withName: call.groupName || 'Groupe',
        withNickname: call.groupName,
        withImage: call.groupImage ?? undefined,
        conversationId,
      },
    }).catch(() => {});
  }, [callType, isIncoming, call.groupName, call.groupImage, conversationId]);

  const closePeer = useCallback(
    (socketId: string) => {
      const c = conns.current.get(socketId);
      if (!c) return;
      if (c.reconnectTimer) clearTimeout(c.reconnectTimer);
      try {
        c.pc.close();
      } catch {
        /* déjà fermé */
      }
      conns.current.delete(socketId);
      updatePeer(socketId, null);
    },
    [updatePeer],
  );

  const teardown = useCallback(() => {
    const t = timers.current;
    if (t.duration) clearInterval(t.duration);
    if (t.ring) clearTimeout(t.ring);
    if (t.alone) clearTimeout(t.alone);
    timers.current = {};
    callAudio.stop();
    for (const id of [...conns.current.keys()]) closePeer(id);
    localRef.current?.getTracks().forEach((tr) => tr.stop());
    localRef.current?.release?.();
    localRef.current = null;
  }, [closePeer]);

  const finish = useCallback(
    (opts: { leave?: boolean; log?: boolean; message?: string } = {}) => {
      if (closedRef.current) return;
      closedRef.current = true;
      if (opts.leave && joinedRef.current) emit('group_call_leave');
      if (opts.log !== false) log();
      if (opts.message) setMessage(opts.message);
      teardown();
      setPhase('ended');
      setTimeout(onClose, opts.message ? 2500 : 1200);
    },
    [emit, log, teardown, onClose],
  );

  const sendSignal = useCallback((to: string, signal: Signal) => emit('group_call_signal', { to, signal }), [emit]);

  const startDuration = useCallback(() => {
    everConnectedRef.current = true;
    const t = timers.current;
    if (t.alone) {
      clearTimeout(t.alone);
      t.alone = undefined;
    }
    if (!t.duration) {
      t.duration = setInterval(() => {
        durationRef.current += 1;
        setDuration(durationRef.current);
      }, 1000);
    }
    setPhase((p) => (p === 'ended' ? p : 'active'));
  }, []);

  const createPeer = useCallback(
    (info: GroupPeerInfo, initiator: boolean) => {
      const existing = conns.current.get(info.socketId);
      if (existing) return existing;
      const rtc = webrtc();
      if (!rtc) return null;
      const pc = new rtc.RTCPeerConnection({ iceServers: iceRef.current ?? [] });
      const conn: PeerConn = { info, pc, initiator, pending: [], restarting: false };
      conns.current.set(info.socketId, conn);
      updatePeer(info.socketId, {}, info);
      const stream = localRef.current;
      stream?.getTracks().forEach((tr) => pc.addTrack(tr, stream));

      pc.addEventListener('icecandidate', (e) => {
        if (e.candidate) sendSignal(info.socketId, { candidate: e.candidate.toJSON() });
      });
      pc.addEventListener('track', (e) => {
        const s = e.streams?.[0];
        if (s) updatePeer(info.socketId, { stream: s });
      });
      pc.addEventListener('negotiationneeded', async () => {
        if (!conn.initiator || !conn.restarting) return;
        conn.restarting = false;
        try {
          const offer = await pc.createOffer({ iceRestart: true });
          await pc.setLocalDescription(offer);
          sendSignal(info.socketId, { description: { type: offer.type, sdp: offer.sdp } as Sdp });
        } catch {
          /* la connexion sera abandonnée */
        }
      });
      pc.addEventListener('connectionstatechange', () => {
        const st = pc.connectionState;
        if (st === 'connected') {
          if (conn.reconnectTimer) {
            clearTimeout(conn.reconnectTimer);
            conn.reconnectTimer = undefined;
          }
          updatePeer(info.socketId, { connected: true });
          startDuration();
        } else if (st === 'disconnected' || st === 'failed') {
          updatePeer(info.socketId, { connected: false });
          if (conn.initiator) {
            conn.restarting = true;
            try {
              pc.restartIce();
            } catch {
              /* ignoré */
            }
          }
          if (!conn.reconnectTimer) {
            conn.reconnectTimer = setTimeout(() => {
              if (pc.connectionState !== 'connected') closePeer(info.socketId);
            }, RECONNECT_TIMEOUT);
          }
        }
      });

      if (initiator) {
        (async () => {
          try {
            const offer = await pc.createOffer({});
            await pc.setLocalDescription(offer);
            sendSignal(info.socketId, { description: { type: offer.type, sdp: offer.sdp } as Sdp });
          } catch {
            closePeer(info.socketId);
          }
        })();
      }
      return conn;
    },
    [updatePeer, sendSignal, startDuration, closePeer],
  );

  const getLocalStream = useCallback(async (type: CallType) => {
    const rtc = webrtc();
    if (!rtc) throw new Error('webrtc indisponible');
    iceRef.current = await getIceServers();
    const stream = await rtc.mediaDevices.getUserMedia({
      audio: true,
      // Plus petit qu'un appel à deux : la vidéo part vers chaque participant
      video: type === 'video' ? { facingMode: 'user', width: 480, height: 360, frameRate: 20 } : false,
    });
    localRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  const enter = useCallback(
    (ack: JoinAck | undefined) => {
      if (closedRef.current) return;
      if (!ack?.ok) {
        const msg =
          ack?.error === 'full'
            ? 'L’appel est complet (8 personnes au plus).'
            : ack?.error === 'ended'
              ? 'L’appel est terminé.'
              : 'Impossible de rejoindre l’appel.';
        finish({ log: false, message: msg });
        return;
      }
      joinedRef.current = true;
      if (ack.callType && ack.callType !== callType) {
        setCallType(ack.callType);
        if (ack.callType === 'audio') {
          localRef.current?.getVideoTracks().forEach((tr) => {
            tr.stop();
            localRef.current?.removeTrack(tr);
          });
        }
      }
      const list = ack.peers ?? [];
      list.forEach((p) => createPeer(p, true));
      setPhase(list.length ? 'active' : 'waiting');
      if (!list.length) {
        timers.current.alone = setTimeout(() => {
          if (!everConnectedRef.current && conns.current.size === 0) finish({ leave: true });
        }, ALONE_TIMEOUT);
      }
    },
    [callType, createPeer, finish],
  );

  const micError = (type: CallType) => "Impossible d'accéder au micro" + (type === 'video' ? ' ou à la caméra' : '');

  // ── Appel lancé ──
  useEffect(() => {
    if (isIncoming) {
      callAudio.startRinging();
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        callAudio.start(true);
        await getLocalStream(call.callType);
      } catch {
        finish({ log: false, message: micError(call.callType) });
        return;
      }
      if (cancelled) return;
      if (!emit('group_call_start', { callType: call.callType }, enter)) {
        finish({ log: false, message: 'Connexion temps réel indisponible' });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sonnerie sans réponse ──
  useEffect(() => {
    if (phase !== 'ringing') return;
    const t = timers.current;
    t.ring = setTimeout(() => finish(), RING_TIMEOUT);
    return () => {
      if (t.ring) clearTimeout(t.ring);
      t.ring = undefined;
    };
  }, [phase, finish]);

  // ── Évènements du serveur ──
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const rtc = webrtc();
    const mine = (p: { conversationId?: string }) => p?.conversationId === conversationId;

    const onSignal = async (p: { conversationId: string; from: string; signal: Signal }) => {
      if (!mine(p) || !joinedRef.current || closedRef.current || !rtc) return;
      let conn = conns.current.get(p.from) ?? null;
      const { description, candidate } = p.signal || {};
      if (description) {
        if (!conn) {
          if (description.type !== 'offer') return;
          conn = createPeer({ socketId: p.from, userId: '', name: 'Membre', image: null }, false);
          if (!conn) return;
        }
        const pc = conn.pc;
        try {
          await pc.setRemoteDescription(new rtc.RTCSessionDescription(description));
          for (const c of conn.pending.splice(0)) {
            try {
              await pc.addIceCandidate(new rtc.RTCIceCandidate(c));
            } catch {
              /* périmé */
            }
          }
          if (description.type === 'offer') {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal(p.from, { description: { type: answer.type, sdp: answer.sdp } as Sdp });
          }
        } catch {
          /* description en double */
        }
      } else if (candidate && conn) {
        if (conn.pc.remoteDescription) {
          try {
            await conn.pc.addIceCandidate(new rtc.RTCIceCandidate(candidate));
          } catch {
            /* ignoré */
          }
        } else {
          conn.pending.push(candidate);
        }
      }
    };

    const onJoined = (p: { conversationId: string; peer: GroupPeerInfo }) => {
      if (!mine(p) || !joinedRef.current || closedRef.current) return;
      const conn = conns.current.get(p.peer.socketId);
      if (conn) {
        conn.info = p.peer;
        updatePeer(p.peer.socketId, p.peer);
      } else createPeer(p.peer, false);
    };

    const onLeft = (p: { conversationId: string; socketId: string }) => {
      if (!mine(p)) return;
      closePeer(p.socketId);
      if (joinedRef.current && everConnectedRef.current && conns.current.size === 0) finish({ leave: true });
    };

    const onState = (p: { conversationId: string; active: boolean; participantIds: string[] }) => {
      if (!mine(p) || joinedRef.current || joiningRef.current || closedRef.current) return;
      if (!p.active) finish();
      else if (myId && p.participantIds.includes(myId)) finish({ log: false });
    };

    const onMoved = (p: { conversationId: string }) => {
      if (!mine(p)) return;
      joinedRef.current = false;
      finish({ message: 'L’appel continue sur un autre appareil.' });
    };
    const onRemoved = (p: { conversationId: string }) => {
      if (!mine(p)) return;
      joinedRef.current = false;
      finish({ message: 'Tu ne fais plus partie de ce groupe.' });
    };

    socket.on('group_call_signal', onSignal);
    socket.on('group_call_peer_joined', onJoined);
    socket.on('group_call_peer_left', onLeft);
    socket.on('group_call_state', onState);
    socket.on('group_call_moved', onMoved);
    socket.on('group_call_removed', onRemoved);
    return () => {
      socket.off('group_call_signal', onSignal);
      socket.off('group_call_peer_joined', onJoined);
      socket.off('group_call_peer_left', onLeft);
      socket.off('group_call_state', onState);
      socket.off('group_call_moved', onMoved);
      socket.off('group_call_removed', onRemoved);
    };
  }, [conversationId, myId, createPeer, sendSignal, updatePeer, closePeer, finish]);

  useEffect(
    () => () => {
      if (joinedRef.current && !closedRef.current) emit('group_call_leave');
      teardown();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // ── Actions ──
  const accept = useCallback(async () => {
    if (closedRef.current) return;
    joiningRef.current = true;
    callAudio.stopRinging();
    if (timers.current.ring) {
      clearTimeout(timers.current.ring);
      timers.current.ring = undefined;
    }
    setPhase('joining');
    try {
      callAudio.start(true);
      await getLocalStream(call.callType);
    } catch {
      finish({ log: false, message: micError(call.callType) });
      return;
    }
    if (!emit('group_call_join', {}, enter)) finish({ log: false, message: 'Connexion temps réel indisponible' });
  }, [call.callType, getLocalStream, emit, enter, finish]);

  const decline = useCallback(() => finish(), [finish]);
  const hangUp = useCallback(() => finish({ leave: true }), [finish]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      localRef.current?.getAudioTracks().forEach((t) => (t.enabled = m));
      return !m;
    });
  }, []);
  const toggleCamera = useCallback(() => {
    setCameraOff((off) => {
      localRef.current?.getVideoTracks().forEach((t) => (t.enabled = off));
      return !off;
    });
  }, []);
  const flipCamera = useCallback(() => {
    const track = localRef.current?.getVideoTracks()[0];
    if (!track) return;
    setFrontCamera((front) => {
      track.applyConstraints({ facingMode: front ? 'environment' : 'user' }).catch(() => {
        (track as unknown as { _switchCamera?: () => void })._switchCamera?.();
      });
      return !front;
    });
  }, []);
  const toggleSpeaker = useCallback(() => {
    setSpeakerState((on) => {
      callAudio.setSpeaker(!on);
      return !on;
    });
  }, []);

  return {
    phase,
    callType,
    peers,
    localStream,
    muted,
    cameraOff,
    speaker,
    frontCamera,
    duration,
    message,
    accept,
    decline,
    hangUp,
    toggleMute,
    toggleCamera,
    flipCamera,
    toggleSpeaker,
  };
}
