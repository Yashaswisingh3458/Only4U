import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

export const CALL_PHASE = {
  IDLE: 'idle',
  CALLING: 'calling',
  INCOMING: 'incoming',
  CONNECTED: 'connected',
  ENDED: 'ended',
};

const ENDED_MS = 1700;

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.services.mozilla.com' },
];

/**
 * Full WebRTC call hook with Firestore signaling.
 *
 * Firestore schema:
 *   calls/{callId}
 *     callerId, calleeId, coupleId, type ('voice'|'video'),
 *     status ('calling'|'connected'|'ended'|'rejected'),
 *     offer { sdp, type }, answer { sdp, type }, createdAt
 *   calls/{callId}/callerCandidates/{id}  — ICE from caller
 *   calls/{callId}/calleeCandidates/{id}  — ICE from callee
 *
 * Add these Firestore rules:
 *   match /calls/{callId} {
 *     allow read, write: if request.auth != null;
 *     match /{col}/{id} {
 *       allow read, write: if request.auth != null;
 *     }
 *   }
 */
export function useCallSession({ uid, coupleId, partnerId } = {}) {
  const [phase, setPhase] = useState(CALL_PHASE.IDLE);
  const [mode, setMode] = useState(null); // 'voice' | 'video'
  const [callError, setCallError] = useState('');
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [incomingCallData, setIncomingCallData] = useState(null);

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const callDocIdRef = useRef(null);
  const unsubCallRef = useRef(null);
  const unsubCandidatesRef = useRef(null);
  const unsubIncomingRef = useRef(null);
  const endedTimerRef = useRef(null);
  const phaseRef = useRef(CALL_PHASE.IDLE);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // ─── cleanup ────────────────────────────────────────────────────────────────

  const stopLocalTracks = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
  }, []);

  const cleanup = useCallback(
    (showEnded = false) => {
      if (unsubCallRef.current) { unsubCallRef.current(); unsubCallRef.current = null; }
      if (unsubCandidatesRef.current) { unsubCandidatesRef.current(); unsubCandidatesRef.current = null; }
      if (pcRef.current) { pcRef.current.close(); pcRef.current = null; }
      stopLocalTracks();
      setRemoteStream(null);
      callDocIdRef.current = null;
      setIncomingCallData(null);

      if (showEnded) {
        setPhase(CALL_PHASE.ENDED);
        endedTimerRef.current = window.setTimeout(() => {
          setPhase(CALL_PHASE.IDLE);
          setMode(null);
        }, ENDED_MS);
      }
    },
    [stopLocalTracks]
  );

  useEffect(() => {
    return () => {
      cleanup(false);
      if (unsubIncomingRef.current) { unsubIncomingRef.current(); unsubIncomingRef.current = null; }
      if (endedTimerRef.current) window.clearTimeout(endedTimerRef.current);
    };
  }, [cleanup]);

  // ─── incoming call listener ──────────────────────────────────────────────────

  useEffect(() => {
    if (!uid || !coupleId) return;

    const q = query(
      collection(db, 'calls'),
      where('calleeId', '==', uid),
      where('status', '==', 'calling')
    );

    const unsub = onSnapshot(q, snapshot => {
      if (phaseRef.current !== CALL_PHASE.IDLE) return;
      snapshot.docChanges().forEach(change => {
        if (change.type !== 'added') return;
        const data = change.doc.data();
        if (!data) return;
        if (data.coupleId !== coupleId) return;

        // Ignore stale calls older than 60 seconds
        const createdMs =
          data.createdAt?.toMillis
            ? data.createdAt.toMillis()
            : (data.createdAt?.seconds || 0) * 1000;
        if (createdMs && Date.now() - createdMs > 60000) return;

        console.log('[call] incoming call detected:', {
          callId: change.doc.id,
          calleeId: data.calleeId,
          callerId: data.callerId,
          coupleId: data.coupleId,
          type: data.type,
          status: data.status,
        });

        setIncomingCallData({ id: change.doc.id, ...data });
        setMode(data.type === 'voice' ? 'voice' : 'video');
        setPhase(CALL_PHASE.INCOMING);
      });
    }, err => {
      console.warn('[call] incoming call listener error:', err);
    });

    unsubIncomingRef.current = unsub;
    return () => { unsub(); unsubIncomingRef.current = null; };
  }, [uid, coupleId]);

  // ─── helpers ─────────────────────────────────────────────────────────────────

  const getMediaStream = useCallback(async callMode => {
    const constraints = {
      audio: true,
      video:
        callMode === 'video'
          ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
          : false,
    };
    if (!navigator?.mediaDevices?.getUserMedia) {
      // Still accessible on localhost, just warn on production
      const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (!isLocalhost) {
        throw new Error('Media access requires HTTPS. Use https://192.168.x.x:3000 or http://localhost:3000');
      }
      throw new Error('Media devices not available in this browser.');
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (err) {
      // Fallback: audio only
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error('Media devices not available.');
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localStreamRef.current = stream;
        setLocalStream(stream);
        return stream;
      } catch (audioErr) {
        throw new Error(`Could not access microphone: ${audioErr?.message || 'Permission denied'}`);
      }
    }
  }, []);

  const buildPeerConnection = useCallback(
    (callDocId, isCaller) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

      // Add local tracks to connection
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      // Receive remote stream
      const remoteStr = new MediaStream();
      pc.ontrack = event => {
        event.streams[0]?.getTracks().forEach(track => remoteStr.addTrack(track));
        // Trigger re-render by creating new reference when tracks arrive
        setRemoteStream(new MediaStream(remoteStr.getTracks()));
      };
      setRemoteStream(remoteStr);

      // Send our ICE candidates to Firestore
      const myCandidatesCol = isCaller ? 'callerCandidates' : 'calleeCandidates';
      pc.onicecandidate = async event => {
        if (event.candidate && callDocId) {
          try {
            await addDoc(
              collection(db, 'calls', callDocId, myCandidatesCol),
              event.candidate.toJSON()
            );
          } catch (e) {
            console.warn('[call] ICE write failed', e);
          }
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        console.log('[call] connectionState:', state);
        if (state === 'connected') {
          setPhase(CALL_PHASE.CONNECTED);
        } else if (['disconnected', 'failed', 'closed'].includes(state)) {
          if (callDocIdRef.current) {
            updateDoc(doc(db, 'calls', callDocIdRef.current), { status: 'ended' }).catch(() => {});
            cleanup(true);
          }
        }
      };

      return pc;
    },
    [cleanup]
  );

  const listenForRemoteCandidates = useCallback((callDocId, isCaller) => {
    const theirCol = isCaller ? 'calleeCandidates' : 'callerCandidates';
    const unsub = onSnapshot(
      collection(db, 'calls', callDocId, theirCol),
      snapshot => {
        snapshot.docChanges().forEach(async change => {
          if (change.type === 'added' && pcRef.current) {
            try {
              const candidate = new RTCIceCandidate(change.doc.data());
              await pcRef.current.addIceCandidate(candidate);
            } catch (e) {
              console.warn('[call] addIceCandidate failed', e);
            }
          }
        });
      }
    );
    unsubCandidatesRef.current = unsub;
  }, []);

  const watchCallDoc = useCallback(
    (callDocId, pc) => {
      const unsub = onSnapshot(doc(db, 'calls', callDocId), async snap => {
        const data = snap.data();
        if (!data) return;
        console.log('[call] watchCallDoc update:', { callDocId, status: data.status, answer: !!data.answer });
        // Set remote description when answer arrives (caller side)
        if (data.answer && pc && !pc.currentRemoteDescription) {
          await pc
            .setRemoteDescription(new RTCSessionDescription(data.answer))
            .catch(err => console.warn('[call] setRemoteDescription failed', err));
        }
        if (data.status === 'rejected' || data.status === 'ended') {
          cleanup(true);
        }
      }, err => {
        console.warn('[call] watchCallDoc error:', err);
      });
      unsubCallRef.current = unsub;
    },
    [cleanup]
  );

  // ─── public actions ────────────────────────────────────────────────────────

  const startVoice = useCallback(async () => {
    if (!uid) { setCallError('No user ID. Please log in.'); return; }
    if (!partnerId) { setCallError('No partner. Please invite or join first.'); return; }
    if (!coupleId) { setCallError('Couple ID not loaded. Please refresh.'); return; }
    try {
      setMode('voice');
      setPhase(CALL_PHASE.CALLING);
      setCallError('');

      await getMediaStream('voice');

      const callDocRef = doc(collection(db, 'calls'));
      callDocIdRef.current = callDocRef.id;
      const pc = buildPeerConnection(callDocRef.id, true);
      pcRef.current = pc;

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await setDoc(callDocRef, {
        callerId: uid,
        calleeId: partnerId,
        coupleId,
        type: 'voice',
        status: 'calling',
        offer: { sdp: offer.sdp, type: offer.type },
        createdAt: serverTimestamp(),
      });

      listenForRemoteCandidates(callDocRef.id, true);
      watchCallDoc(callDocRef.id, pc);
    } catch (err) {
      console.error('[call] startVoice failed', err);
      setCallError(err.message || 'Could not start voice call.');
      cleanup(false);
      setPhase(CALL_PHASE.IDLE);
      setMode(null);
    }
  }, [uid, partnerId, coupleId, getMediaStream, buildPeerConnection, listenForRemoteCandidates, watchCallDoc, cleanup]);

  const startVideo = useCallback(async () => {
    if (!uid) { setCallError('No user ID. Please log in.'); return; }
    if (!partnerId) { setCallError('No partner. Please invite or join first.'); return; }
    if (!coupleId) { setCallError('Couple ID not loaded. Please refresh.'); return; }
    try {
      setMode('video');
      setPhase(CALL_PHASE.CALLING);
      setCallError('');

      await getMediaStream('video');

      const callDocRef = doc(collection(db, 'calls'));
      callDocIdRef.current = callDocRef.id;
      const pc = buildPeerConnection(callDocRef.id, true);
      pcRef.current = pc;

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await setDoc(callDocRef, {
        callerId: uid,
        calleeId: partnerId,
        coupleId,
        type: 'video',
        status: 'calling',
        offer: { sdp: offer.sdp, type: offer.type },
        createdAt: serverTimestamp(),
      });

      listenForRemoteCandidates(callDocRef.id, true);
      watchCallDoc(callDocRef.id, pc);
    } catch (err) {
      console.error('[call] startVideo failed', err);
      setCallError(err.message || 'Could not start video call.');
      cleanup(false);
      setPhase(CALL_PHASE.IDLE);
      setMode(null);
    }
  }, [uid, partnerId, coupleId, getMediaStream, buildPeerConnection, listenForRemoteCandidates, watchCallDoc, cleanup]);

  const acceptIncoming = useCallback(
    async (nextMode = 'video') => {
      if (!incomingCallData) return;
      const { id: callDocId, offer, type } = incomingCallData;
      const acceptMode = nextMode === 'voice' ? 'voice' : (type || 'video');

      try {
        setMode(acceptMode);
        setPhase(CALL_PHASE.CALLING);
        callDocIdRef.current = callDocId;

        await getMediaStream(acceptMode);

        const pc = buildPeerConnection(callDocId, false);
        pcRef.current = pc;

        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        await updateDoc(doc(db, 'calls', callDocId), {
          answer: { sdp: answer.sdp, type: answer.type },
          status: 'connected',
        });

        listenForRemoteCandidates(callDocId, false);

        // Watch for the caller ending the call
        const unsub = onSnapshot(doc(db, 'calls', callDocId), snap => {
          const data = snap.data();
          if (data?.status === 'ended') cleanup(true);
        });
        unsubCallRef.current = unsub;
      } catch (err) {
        console.error('[call] acceptIncoming failed', err);
        setCallError(err.message || 'Could not accept call.');
        cleanup(false);
        setPhase(CALL_PHASE.IDLE);
        setMode(null);
      }
    },
    [incomingCallData, getMediaStream, buildPeerConnection, listenForRemoteCandidates, cleanup]
  );

  const rejectIncoming = useCallback(async () => {
    if (incomingCallData?.id) {
      try {
        await updateDoc(doc(db, 'calls', incomingCallData.id), { status: 'rejected' });
      } catch (e) {
        console.warn('[call] reject failed', e);
      }
    }
    setIncomingCallData(null);
    setPhase(CALL_PHASE.IDLE);
    setMode(null);
  }, [incomingCallData]);

  const endCall = useCallback(async () => {
    if (callDocIdRef.current) {
      try {
        await updateDoc(doc(db, 'calls', callDocIdRef.current), { status: 'ended' });
      } catch (e) {
        console.warn('[call] end failed', e);
      }
    }
    cleanup(true);
  }, [cleanup]);

  // Live mic/camera control without restarting the call
  const setMicMuted = useCallback(muted => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(t => { t.enabled = !muted; });
    }
  }, []);

  const setCameraEnabled = useCallback(enabled => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach(t => { t.enabled = enabled; });
    }
  }, []);

  const showVoiceUi =
    (phase === CALL_PHASE.CALLING || phase === CALL_PHASE.CONNECTED) && mode === 'voice';
  const showVideoUi =
    (phase === CALL_PHASE.CALLING || phase === CALL_PHASE.CONNECTED) && mode === 'video';
  const showIncomingUi = phase === CALL_PHASE.INCOMING;
  const showEndedUi = phase === CALL_PHASE.ENDED;

  return {
    phase,
    mode,
    callError,
    CALL_PHASE,
    localStream,
    remoteStream,
    startVoice,
    startVideo,
    acceptIncoming,
    rejectIncoming,
    endCall,
    setMicMuted,
    setCameraEnabled,
    showVoiceUi,
    showVideoUi,
    showIncomingUi,
    showEndedUi,
  };
}