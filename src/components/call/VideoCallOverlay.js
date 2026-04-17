import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './callTheme.css';
import './VideoCallOverlay.css';

function MicIcon({ muted }) {
  return (
    <svg className="videoCallFabIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        d="M12 14a3 3 0 003-3V5a3 3 0 10-6 0v6a3 3 0 003 3z" />
      <path strokeWidth="2" strokeLinecap="round" d="M19 11a7 7 0 01-14 0" />
      <path strokeWidth="2" strokeLinecap="round" d="M12 19v2" />
      {muted ? <path strokeWidth="2" strokeLinecap="round" d="M2 2l20 20" /> : null}
    </svg>
  );
}

function CameraIcon({ off }) {
  return (
    <svg className="videoCallFabIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeWidth="2" strokeLinejoin="round"
        d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V7a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
      <circle cx="12" cy="13" r="4" strokeWidth="2" />
      {off ? <path strokeWidth="2" strokeLinecap="round" d="M2 2l20 20" /> : null}
    </svg>
  );
}

function SwitchCameraIcon() {
  return (
    <svg className="videoCallFabIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );
}

function PhoneDownIcon() {
  return (
    <svg className="videoCallFabIcon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V21c0 .55-.45 1-1 1C9.61 22 2 14.39 2 5c0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
    </svg>
  );
}

function selfInitialFromUser(uid) {
  if (!uid) return 'Y';
  return uid.slice(-2).toUpperCase();
}

export default function VideoCallOverlay({
  open,
  callPhase,
  partnerName,
  partnerEmail,
  selfUserId,
  localStream,
  remoteStream,
  onMicToggle,
  onCameraToggle,
  onClose,
}) {
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [facingIdx, setFacingIdx] = useState(0);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);

  const remoteVideoRef = useRef(null);
  const selfVideoRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setMicMuted(false);
      setCamOff(false);
      setFacingIdx(0);
      setHasRemoteVideo(false);
      return undefined;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Attach remote stream to remote video element
  useEffect(() => {
    const vid = remoteVideoRef.current;
    if (!vid) return;
    if (remoteStream) {
      vid.srcObject = remoteStream;
      // Check if there are actual video tracks
      const hasVideo = remoteStream.getVideoTracks().length > 0;
      setHasRemoteVideo(hasVideo);
    } else {
      vid.srcObject = null;
      setHasRemoteVideo(false);
    }
  }, [remoteStream]);

  // Attach local stream to self preview
  useEffect(() => {
    const vid = selfVideoRef.current;
    if (!vid) return;
    if (localStream) {
      vid.srcObject = localStream;
    } else {
      vid.srcObject = null;
    }
  }, [localStream]);

  // Keep mic in sync with tracks
  useEffect(() => {
    if (!localStream) return;
    localStream.getAudioTracks().forEach(t => { t.enabled = !micMuted; });
  }, [micMuted, localStream]);

  // Keep camera in sync with tracks
  useEffect(() => {
    if (!localStream) return;
    localStream.getVideoTracks().forEach(t => { t.enabled = !camOff; });
  }, [camOff, localStream]);

  const handleMicToggle = () => {
    const next = !micMuted;
    setMicMuted(next);
    onMicToggle?.(next);
  };

  const handleCamToggle = () => {
    const next = !camOff;
    setCamOff(next);
    onCameraToggle?.(!next); // enabled = !off
  };

  if (!open) return null;

  const label = partnerName || partnerEmail?.split('@')[0] || 'Partner';
  const selfInitial = selfInitialFromUser(selfUserId);
  const facingLabel = facingIdx % 2 === 0 ? 'Front' : 'Back';
  const isConnecting = callPhase === 'calling';

  const node = (
    <div className="videoCallRoot" role="dialog" aria-modal="true" aria-label="Video call">
      <div className="videoCallTopBar">
        <span className="videoCallSpacer" />
        <button type="button" className="videoCallMin" onClick={onClose} aria-label="Minimize">↓</button>
      </div>

      {/* Remote video (full screen) */}
      <div className="videoCallPartner">
        <div className="videoCallPartnerBg" aria-hidden />
        <div className="videoCallPartnerGrid" aria-hidden />
        <div className="videoCallPartnerGlow" aria-hidden />
        <div className="videoCallDim" aria-hidden />
        {isConnecting ? <div className="videoCallPartnerShimmer" aria-hidden /> : null}

        {/* Real remote video — hidden when no stream, shown when connected */}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: 2,
            display: hasRemoteVideo && !isConnecting ? 'block' : 'none',
          }}
        />

        {/* Placeholder shown while connecting or no video */}
        {(!hasRemoteVideo || isConnecting) && (
          <div className="videoCallPartnerPlaceholder" style={{ zIndex: 3 }}>
            <p className="videoCallPartnerLabel">{label}</p>
            <p className="videoCallPartnerHint">
              {isConnecting ? 'Connecting…' : 'Camera off'}
            </p>
            {isConnecting ? (
              <div className="callLoadingDots" aria-hidden><span /><span /><span /></div>
            ) : null}
          </div>
        )}

        {/* Self video (picture-in-picture) */}
        <div className="videoCallSelf">
          {localStream && !camOff ? (
            <video
              ref={selfVideoRef}
              autoPlay
              playsInline
              muted
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <div className={`videoCallSelfInner ${camOff ? 'camOff' : ''}`}>
              <span className="videoCallSelfBadge">{camOff ? 'Camera off' : 'You'}</span>
              {!camOff && <span className="videoCallSelfInitial">{selfInitial}</span>}
              <span className="videoCallSelfBadge" style={{ fontSize: 9, opacity: 0.75 }}>{facingLabel}</span>
            </div>
          )}
        </div>
      </div>

      <div className="videoCallControlsBar">
        <div className="videoCallControls">
          <button
            type="button"
            className={`videoCallFab ${micMuted ? 'videoCallFabActive' : ''}`}
            onClick={handleMicToggle}
            aria-label={micMuted ? 'Unmute' : 'Mute'}
          >
            <MicIcon muted={micMuted} />
          </button>
          <button
            type="button"
            className={`videoCallFab ${camOff ? 'videoCallFabActive' : ''}`}
            onClick={handleCamToggle}
            aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
          >
            <CameraIcon off={camOff} />
          </button>
          <button
            type="button"
            className="videoCallFab"
            onClick={() => setFacingIdx(i => i + 1)}
            aria-label="Switch camera"
          >
            <SwitchCameraIcon />
          </button>
          <button type="button" className="videoCallFab videoCallFabEnd" onClick={onClose} aria-label="End call">
            <PhoneDownIcon />
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}