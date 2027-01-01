'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { currentIceConfig, prefetchIceConfig } from '@/lib/iceServers';
import { saveCallEntry } from '@/lib/callLog';
import type { GroupCall } from '@/store/callStore';

/**
 * Appel de groupe en maillage WebRTC : une connexion directe avec chaque autre
 * participant (8 personnes au plus, limite fixée par le serveur).
 *
 * Signaling (chat.gateway) :
 *  - group_call_start / group_call_join → la liste des présents ;
 *  - le nouvel arrivant envoie une offre à chacun (pas d'offres croisées) ;
 *  - group_call_signal porte offres, réponses et candidats ICE vers un socket précis ;
 *  - group_call_peer_joined / group_call_peer_left tiennent la liste à jour.
 * Le même protocole est utilisé par l'appli mobile.
 */

const RING_TIMEOUT = 35000;
/** Personne n'a rejoint l'appel lancé : on raccroche. */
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

type Signal = { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };

interface PeerConn {
  info: GroupPeerInfo;
  pc: RTCPeerConnection;
  initiator: boolean;
  pending: RTCIceCandidateInit[];
  restarting: boolean;
  reconnectTimer?: ReturnType<typeof setTimeout>;
}

type JoinAck = { ok: boolean; error?: string; callType?: 'audio' | 'video'; peers?: GroupPeerInfo[] };

export function useGroupCall(socket: Socket | null, call: GroupCall, myId: string | undefined, onClose: () => void) {
  const { conversationId, isIncoming } = call;
  const [phase, setPhase] = useState<GroupCallPhase>(isIncoming ? 'ringing' : 'joining');
  const [callType, setCallType] = useState(call.callType);
  const [peers, setPeers] = useState<GroupPeer[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [duration, setDuration] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  const conns = useRef(new Map<string, PeerConn>());
  const localRef = useRef<MediaStream | null>(null);
  const closedRef = useRef(false);
  const joinedRef = useRef(false);
  /** Entrée demandée au serveur (l'état diffusé peut arriver avant la réponse) */
  const joiningRef = useRef(!isIncoming);
  const everConnectedRef = useRef(false);
  const durationRef = useRef(0);
  const timers = useRef<{ duration?: ReturnType<typeof setInterval>; ring?: ReturnType<typeof setTimeout>; alone?: ReturnType<typeof setTimeout> }>({});

  const updatePeer = useCallback((socketId: string, patch: Partial<GroupPeer> | null, info?: GroupPeerInfo) => {
    setPeers((list) => {
      if (patch === null) return list.filter((p) => p.socketId !== socketId);
      const i = list.findIndex((p) => p.socketId === socketId);
      if (i === -1) {
        if (!info) return list;
        return [...list, { ...info, stream: null, connected: false, ...patch }];
      }
      const next = list.slice();
      next[i] = { ...next[i], ...patch };
      return next;
    });
  }, []);

  const log = useCallback(() => {
    const answered = everConnectedRef.current;
    saveCallEntry({
      type: callType,
      direction: isIncoming ? 'incoming' : 'outgoing',
      status: answered ? 'answered' : 'missed',
      duration: answered ? durationRef.current : undefined,
      withName: call.groupName || 'Groupe',
      withNickname: call.groupName,
      withImage: call.groupImage ?? undefined,
      conversationId,
      timestamp: new Date().toISOString(),
    }).catch(() => {});
  }, [callType, isIncoming, call.groupName, call.groupImage, conversationId]);

  const closePeer = useCallback((socketId: string) => {
    const c = conns.current.get(socketId);
    if (!c) return;
    if (c.reconnectTimer) clearTimeout(c.reconnectTimer);
    try { c.pc.close(); } catch { /* déjà fermé */ }
    conns.current.delete(socketId);
    updatePeer(socketId, null);
  }, [updatePeer]);

  const teardown = useCallback(() => {
    const t = timers.current;
    if (t.duration) clearInterval(t.duration);
    if (t.ring) clearTimeout(t.ring);
    if (t.alone) clearTimeout(t.alone);
    timers.current = {};
    for (const id of [...conns.current.keys()]) closePeer(id);
    localRef.current?.getTracks().forEach((tr) => tr.stop());
    localRef.current = null;
  }, [closePeer]);

  /** Termine l'appel une seule fois. `leave` prévient le serveur. */
  const finish = useCallback((opts: { leave?: boolean; log?: boolean; message?: string } = {}) => {
    if (closedRef.current) return;
    closedRef.current = true;
    if (opts.leave && joinedRef.current) socket?.emit('group_call_leave', { conversationId });
    if (opts.log !== false) log();
    if (opts.message) setMessage(opts.message);
    teardown();
    setPhase('ended');
    setTimeout(onClose, opts.message ? 2500 : 1200);
  }, [socket, conversationId, log, teardown, onClose]);

  const sendSignal = useCallback((to: string, signal: Signal) => {
    socket?.emit('group_call_signal', { conversationId, to, signal });
  }, [socket, conversationId]);

  const startDuration = useCallback(() => {
    everConnectedRef.current = true;
    const t = timers.current;
    if (t.alone) { clearTimeout(t.alone); t.alone = undefined; }
    if (!t.duration) {
      t.duration = setInterval(() => { durationRef.current += 1; setDuration(durationRef.current); }, 1000);
    }
    setPhase((p) => (p === 'ended' ? p : 'active'));
  }, []);

  const createPeer = useCallback((info: GroupPeerInfo, initiator: boolean) => {
    const existing = conns.current.get(info.socketId);
    if (existing) return existing;
    const pc = new RTCPeerConnection(currentIceConfig());
    const conn: PeerConn = { info, pc, initiator, pending: [], restarting: false };
    conns.current.set(info.socketId, conn);
    updatePeer(info.socketId, {}, info);
    localRef.current?.getTracks().forEach((tr) => pc.addTrack(tr, localRef.current!));

    pc.onicecandidate = (e) => { if (e.candidate) sendSignal(info.socketId, { candidate: e.candidate.toJSON() }); };
    pc.ontrack = (e) => { if (e.streams[0]) updatePeer(info.socketId, { stream: e.streams[0] }); };
    // Après un ICE restart, seul l'initiateur de la paire renvoie une offre
    pc.onnegotiationneeded = async () => {
      if (!conn.initiator || !conn.restarting) return;
      conn.restarting = false;
      try {
        const offer = await pc.createOffer({ iceRestart: true });
        await pc.setLocalDescription(offer);
        sendSignal(info.socketId, { description: pc.localDescription!.toJSON() });
      } catch { /* la connexion sera abandonnée */ }
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'connected') {
        if (conn.reconnectTimer) { clearTimeout(conn.reconnectTimer); conn.reconnectTimer = undefined; }
        updatePeer(info.socketId, { connected: true });
        startDuration();
      } else if (st === 'disconnected' || st === 'failed') {
        updatePeer(info.socketId, { connected: false });
        if (conn.initiator) {
          conn.restarting = true;
          try { pc.restartIce(); } catch { /* ignoré */ }
        }
        if (!conn.reconnectTimer) {
          conn.reconnectTimer = setTimeout(() => {
            if (pc.connectionState !== 'connected') closePeer(info.socketId);
          }, RECONNECT_TIMEOUT);
        }
      }
    };

    if (initiator) {
      (async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendSignal(info.socketId, { description: pc.localDescription!.toJSON() });
        } catch { closePeer(info.socketId); }
      })();
    }
    return conn;
  }, [updatePeer, sendSignal, startDuration, closePeer]);

  const getLocalStream = useCallback(async (type: 'audio' | 'video') => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(type === 'video' ? { audio: true, video: true } : { audio: true });
    } catch (err) {
      // Pas de caméra : on rejoint en audio seulement
      if (type !== 'video') throw err;
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setCameraOff(true);
    }
    localRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  /** Après l'accord du serveur : offres vers les présents. */
  const enter = useCallback((ack: JoinAck | undefined) => {
    if (closedRef.current) return;
    if (!ack?.ok) {
      const msg = ack?.error === 'full' ? 'L’appel est complet (8 personnes au plus).'
        : ack?.error === 'ended' ? 'L’appel est terminé.'
        : 'Impossible de rejoindre l’appel.';
      finish({ log: false, message: msg });
      return;
    }
    joinedRef.current = true;
    if (ack.callType && ack.callType !== callType) {
      setCallType(ack.callType);
      // Appel audio déjà en cours : la caméra ne sert pas
      if (ack.callType === 'audio') localRef.current?.getVideoTracks().forEach((tr) => { tr.stop(); localRef.current?.removeTrack(tr); });
    }
    const list = ack.peers ?? [];
    list.forEach((p) => createPeer(p, true));
    setPhase(list.length ? 'active' : 'waiting');
    if (!list.length) {
      timers.current.alone = setTimeout(() => {
        if (!everConnectedRef.current && conns.current.size === 0) finish({ leave: true });
      }, ALONE_TIMEOUT);
    }
  }, [callType, createPeer, finish]);

  // ── Appel lancé : micro/caméra puis entrée dans l'appel ──
  useEffect(() => { prefetchIceConfig(); }, []);
  useEffect(() => {
    if (isIncoming || !socket) return;
    let cancelled = false;
    (async () => {
      try {
        await getLocalStream(call.callType);
      } catch {
        finish({ log: false, message: 'Impossible d’accéder au micro' + (call.callType === 'video' ? ' ou à la caméra.' : '.') });
        return;
      }
      if (cancelled) return;
      socket.emit('group_call_start', { conversationId, callType: call.callType }, (ack: JoinAck) => enter(ack));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sonnerie sans réponse ──
  useEffect(() => {
    if (phase !== 'ringing') return;
    const t = timers.current;
    t.ring = setTimeout(() => finish(), RING_TIMEOUT);
    return () => { if (t.ring) clearTimeout(t.ring); t.ring = undefined; };
  }, [phase, finish]);

  // ── Évènements du serveur ──
  useEffect(() => {
    if (!socket) return;
    const mine = (p: { conversationId?: string }) => p?.conversationId === conversationId;

    const onSignal = async (p: { conversationId: string; from: string; signal: Signal }) => {
      if (!mine(p) || !joinedRef.current || closedRef.current) return;
      let conn = conns.current.get(p.from);
      const { description, candidate } = p.signal || {};
      if (description) {
        if (!conn) {
          if (description.type !== 'offer') return;
          conn = createPeer({ socketId: p.from, userId: '', name: 'Membre', image: null }, false);
        }
        const pc = conn.pc;
        try {
          await pc.setRemoteDescription(description);
          for (const c of conn.pending.splice(0)) { try { await pc.addIceCandidate(c); } catch { /* périmé */ } }
          if (description.type === 'offer') {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal(p.from, { description: pc.localDescription!.toJSON() });
          }
        } catch { /* description en double */ }
      } else if (candidate && conn) {
        if (conn.pc.remoteDescription) {
          try { await conn.pc.addIceCandidate(candidate); } catch { /* ignoré */ }
        } else {
          conn.pending.push(candidate);
        }
      }
    };

    // Un nouvel arrivant : il va nous envoyer une offre
    const onJoined = (p: { conversationId: string; peer: GroupPeerInfo }) => {
      if (!mine(p) || !joinedRef.current || closedRef.current) return;
      const conn = conns.current.get(p.peer.socketId);
      if (conn) { conn.info = p.peer; updatePeer(p.peer.socketId, p.peer); }
      else createPeer(p.peer, false);
    };

    const onLeft = (p: { conversationId: string; socketId: string }) => {
      if (!mine(p)) return;
      closePeer(p.socketId);
      // Tout le monde est parti : l'appel est fini
      if (joinedRef.current && everConnectedRef.current && conns.current.size === 0) finish({ leave: true });
    };

    // Sonnerie : l'appel s'est terminé, ou on a décroché sur un autre appareil
    const onState = (p: { conversationId: string; active: boolean; participantIds: string[] }) => {
      if (!mine(p) || joinedRef.current || joiningRef.current || closedRef.current) return;
      if (!p.active) finish();
      else if (myId && p.participantIds.includes(myId)) finish({ log: false });
    };

    // Repris sur un autre appareil, ou retiré du groupe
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
  }, [socket, conversationId, myId, createPeer, sendSignal, updatePeer, closePeer, finish]);

  // Fermeture de l'onglet : on quitte l'appel proprement
  useEffect(() => {
    const onUnload = () => { if (joinedRef.current && !closedRef.current) socket?.emit('group_call_leave', { conversationId }); };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [socket, conversationId]);

  useEffect(() => () => {
    if (joinedRef.current && !closedRef.current) socket?.emit('group_call_leave', { conversationId });
    teardown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Actions ──
  const accept = useCallback(async () => {
    if (!socket || closedRef.current) return;
    joiningRef.current = true;
    if (timers.current.ring) { clearTimeout(timers.current.ring); timers.current.ring = undefined; }
    setPhase('joining');
    try {
      await getLocalStream(call.callType);
    } catch {
      finish({ log: false, message: 'Impossible d’accéder au micro' + (call.callType === 'video' ? ' ou à la caméra.' : '.') });
      return;
    }
    socket.emit('group_call_join', { conversationId }, (ack: JoinAck) => enter(ack));
  }, [socket, call.callType, conversationId, getLocalStream, enter, finish]);

  const decline = useCallback(() => finish(), [finish]);
  const hangUp = useCallback(() => finish({ leave: true }), [finish]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      localRef.current?.getAudioTracks().forEach((tr) => { tr.enabled = m; });
      return !m;
    });
  }, []);
  const toggleCamera = useCallback(() => {
    setCameraOff((off) => {
      localRef.current?.getVideoTracks().forEach((tr) => { tr.enabled = off; });
      return !off;
    });
  }, []);

  return { phase, callType, peers, localStream, muted, cameraOff, duration, message, accept, decline, hangUp, toggleMute, toggleCamera };
}
