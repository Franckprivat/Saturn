import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaStream, RTCPeerConnection } from 'react-native-webrtc';
import { api } from '@/lib/api';
import { callAudio } from '@/lib/call-audio';
import { getSocket } from '@/lib/socket';
import { getIceServers, webrtc } from '@/lib/webrtc';
import type { ActiveCall } from '@/store/call';

/**
 * Logique d'un appel WebRTC, alignée sur le site (frontend-web/components/CallModal.tsx) :
 * mêmes évènements Socket.IO (call_offer, call_answer, call_ice_candidate,
 * call_renegotiate, call_end, call_reject), donc un téléphone peut appeler le
 * site et inversement.
 */

const RING_TIMEOUT = 35000;
const RECONNECT_TIMEOUT = 15000;

export type CallStatus = 'ringing' | 'connecting' | 'active' | 'reconnecting' | 'ended';
export type CallQuality = 'good' | 'medium' | 'poor';

type Sdp = { type: string; sdp: string };
type Candidate = { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null };

async function measureQuality(pc: RTCPeerConnection): Promise<CallQuality | null> {
  try {
    const stats = await pc.getStats();
    let rtt: number | undefined;
    stats.forEach((report: { type?: string; nominated?: boolean; currentRoundTripTime?: number }) => {
      if (report.type === 'candidate-pair' && report.nominated && report.currentRoundTripTime !== undefined) {
        rtt = report.currentRoundTripTime;
      }
    });
    if (rtt === undefined) return null;
    if (rtt < 0.15) return 'good';
    if (rtt < 0.4) return 'medium';
    return 'poor';
  } catch {
    return null;
  }
}

export function useCallSession(call: ActiveCall, onClose: () => void) {
  const { conversationId, callType, isIncoming, incomingOffer } = call;
  const video = callType === 'video';

  const [status, setStatus] = useState<CallStatus>('ringing');
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [speaker, setSpeakerState] = useState(video);
  const [frontCamera, setFrontCamera] = useState(true);
  const [duration, setDuration] = useState(0);
  const [quality, setQuality] = useState<CallQuality | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const pendingRef = useRef<Candidate[]>([]);
  const closedRef = useRef(false);
  const loggedRef = useRef(false);
  const renegotiatingRef = useRef(false);
  const durationRef = useRef(0);
  const timers = useRef<{
    duration?: ReturnType<typeof setInterval>;
    quality?: ReturnType<typeof setInterval>;
    ring?: ReturnType<typeof setTimeout>;
    reconnect?: ReturnType<typeof setTimeout>;
  }>({});

  const emit = useCallback(
    (event: string, payload: Record<string, unknown> = {}) => {
      getSocket()?.emit(event, { conversationId, ...payload });
    },
    [conversationId],
  );

  const logCall = useCallback(
    (st: 'answered' | 'missed') => {
      if (loggedRef.current) return;
      loggedRef.current = true;
      api('/calls', {
        method: 'POST',
        body: {
          type: callType,
          direction: isIncoming ? 'incoming' : 'outgoing',
          status: st,
          withName: call.peerName || 'Inconnu',
          withNickname: call.peerName,
          withImage: call.peerImage ?? undefined,
          conversationId,
        },
      }).catch(() => {});
    },
    [callType, isIncoming, call.peerName, call.peerImage, conversationId],
  );

  const clearTimers = useCallback(() => {
    const t = timers.current;
    if (t.duration) clearInterval(t.duration);
    if (t.quality) clearInterval(t.quality);
    if (t.ring) clearTimeout(t.ring);
    if (t.reconnect) clearTimeout(t.reconnect);
    timers.current = {};
  }, []);

  const teardown = useCallback(() => {
    clearTimers();
    callAudio.stop();
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current?.release?.();
    localRef.current = null;
    try {
      pcRef.current?.close();
    } catch {
      /* déjà fermé */
    }
    pcRef.current = null;
  }, [clearTimers]);

  /** Termine l'appel une seule fois ; `notify` prévient l'autre côté. */
  const finish = useCallback(
    (opts: { notify?: boolean; reject?: boolean; missed?: boolean; message?: string } = {}) => {
      if (closedRef.current) return;
      closedRef.current = true;
      if (opts.reject) emit('call_reject');
      else if (opts.notify) emit('call_end');
      if (opts.missed) logCall('missed');
      if (opts.message) setError(opts.message);
      teardown();
      setStatus('ended');
      setTimeout(onClose, opts.message ? 2500 : 1200);
    },
    [emit, logCall, teardown, onClose],
  );

  const flushCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc?.remoteDescription) return;
    const rtc = webrtc();
    const pending = pendingRef.current;
    pendingRef.current = [];
    for (const c of pending) {
      try {
        await pc.addIceCandidate(rtc ? new rtc.RTCIceCandidate(c) : c);
      } catch {
        /* candidat périmé */
      }
    }
  }, []);

  const getLocalStream = useCallback(async () => {
    const rtc = webrtc();
    if (!rtc) throw new Error('webrtc indisponible');
    const stream = await rtc.mediaDevices.getUserMedia({
      audio: true,
      video: video ? { facingMode: 'user', width: 640, height: 480, frameRate: 24 } : false,
    });
    localRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, [video]);

  const buildPeer = useCallback(
    async (stream: MediaStream) => {
      const rtc = webrtc();
      if (!rtc) throw new Error('webrtc indisponible');
      const pc = new rtc.RTCPeerConnection({ iceServers: await getIceServers() });
      pcRef.current = pc;
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      pc.addEventListener('icecandidate', (e) => {
        if (e.candidate) emit('call_ice_candidate', { candidate: e.candidate.toJSON() });
      });
      pc.addEventListener('track', (e) => {
        const s = e.streams?.[0];
        if (s) setRemoteStream(s);
      });
      // Renégociation après ICE restart : seul l'appelant initie (évite les offres croisées)
      pc.addEventListener('negotiationneeded', async () => {
        if (!renegotiatingRef.current) return;
        renegotiatingRef.current = false;
        try {
          const offer = await pc.createOffer({ iceRestart: true });
          await pc.setLocalDescription(offer);
          emit('call_renegotiate', { offer });
        } catch {
          /* la connexion finira par échouer */
        }
      });
      pc.addEventListener('connectionstatechange', () => {
        const st = pc.connectionState;
        const t = timers.current;
        if (st === 'connected') {
          setStatus('active');
          logCall('answered');
          if (t.ring) clearTimeout(t.ring);
          if (t.reconnect) clearTimeout(t.reconnect);
          t.ring = undefined;
          t.reconnect = undefined;
          if (!t.duration) {
            t.duration = setInterval(() => {
              durationRef.current += 1;
              setDuration(durationRef.current);
            }, 1000);
          }
          if (!t.quality) {
            t.quality = setInterval(async () => {
              const q = await measureQuality(pc);
              if (q) setQuality(q);
            }, 3000);
          }
        } else if (st === 'disconnected' || st === 'failed') {
          setStatus((s) => (s === 'active' ? 'reconnecting' : s));
          setQuality('poor');
          if (!isIncoming) {
            renegotiatingRef.current = true;
            try {
              pc.restartIce();
            } catch {
              /* ignoré */
            }
          }
          if (!t.reconnect) {
            t.reconnect = setTimeout(() => {
              if (pc.connectionState !== 'connected') finish({ notify: true });
            }, RECONNECT_TIMEOUT);
          }
        } else if (st === 'closed') {
          finish();
        }
      });
      return pc;
    },
    [emit, logCall, finish, isIncoming],
  );

  // ── Appel sortant : micro/caméra, offre, sonnerie côté appelé ──
  useEffect(() => {
    if (isIncoming) {
      callAudio.startRinging();
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        callAudio.start(video);
        const stream = await getLocalStream();
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const pc = await buildPeer(stream);
        const offer = await pc.createOffer({});
        await pc.setLocalDescription(offer);
        emit('call_offer', { offer, callType });
      } catch {
        finish({ message: "Impossible d'accéder au micro" + (video ? ' ou à la caméra' : '') });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sonnerie sans réponse ──
  useEffect(() => {
    if (status !== 'ringing' && status !== 'connecting') return;
    const t = timers.current;
    t.ring = setTimeout(() => {
      finish({ notify: !isIncoming, missed: true });
    }, RING_TIMEOUT);
    return () => {
      if (t.ring) clearTimeout(t.ring);
      t.ring = undefined;
    };
  }, [status, isIncoming, finish]);

  // ── Évènements du serveur ──
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const rtc = webrtc();
    const onAnswered = async ({ answer }: { answer: Sdp }) => {
      const pc = pcRef.current;
      if (!pc || !rtc) return;
      try {
        await pc.setRemoteDescription(new rtc.RTCSessionDescription(answer));
        await flushCandidates();
        setStatus((s) => (s === 'ringing' ? 'connecting' : s));
      } catch {
        /* réponse en double */
      }
    };
    const onIce = async ({ candidate }: { candidate?: Candidate | null }) => {
      if (!candidate) return;
      const pc = pcRef.current;
      if (pc?.remoteDescription && rtc) {
        try {
          await pc.addIceCandidate(new rtc.RTCIceCandidate(candidate));
        } catch {
          /* ignoré */
        }
      } else {
        pendingRef.current.push(candidate);
      }
    };
    const onRenegotiate = async ({ offer }: { offer: Sdp }) => {
      const pc = pcRef.current;
      if (!pc || !rtc) return;
      try {
        await pc.setRemoteDescription(new rtc.RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        emit('call_answer', { answer });
      } catch {
        /* ignoré */
      }
    };
    // L'appelant a raccroché avant qu'on décroche → appel manqué
    const onEnded = () => finish({ missed: isIncoming && !pcRef.current });
    const onRejected = () => finish({ missed: true });

    socket.on('call_answered', onAnswered);
    socket.on('call_ice_candidate', onIce);
    socket.on('call_renegotiate', onRenegotiate);
    socket.on('call_ended', onEnded);
    socket.on('call_rejected', onRejected);
    return () => {
      socket.off('call_answered', onAnswered);
      socket.off('call_ice_candidate', onIce);
      socket.off('call_renegotiate', onRenegotiate);
      socket.off('call_ended', onEnded);
      socket.off('call_rejected', onRejected);
    };
  }, [emit, finish, flushCandidates, isIncoming]);

  useEffect(() => () => teardown(), [teardown]);

  // ── Actions ──
  const accept = useCallback(async () => {
    const rtc = webrtc();
    if (!incomingOffer || !rtc || closedRef.current) return;
    callAudio.stopRinging();
    setStatus('connecting');
    try {
      callAudio.start(video);
      const stream = await getLocalStream();
      const pc = await buildPeer(stream);
      await pc.setRemoteDescription(new rtc.RTCSessionDescription(incomingOffer));
      await flushCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      emit('call_answer', { answer });
    } catch {
      finish({ notify: true, message: "Impossible d'accéder au micro" + (video ? ' ou à la caméra' : '') });
    }
  }, [incomingOffer, video, getLocalStream, buildPeer, flushCandidates, emit, finish]);

  const reject = useCallback(() => finish({ reject: true, missed: true }), [finish]);
  const hangUp = useCallback(() => finish({ notify: true, missed: status === 'ringing' && !isIncoming }), [finish, status, isIncoming]);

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
        // Anciennes versions : méthode historique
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
    status,
    duration,
    quality,
    error,
    muted,
    cameraOff,
    speaker,
    frontCamera,
    localStream,
    remoteStream,
    accept,
    reject,
    hangUp,
    toggleMute,
    toggleCamera,
    flipCamera,
    toggleSpeaker,
  };
}
