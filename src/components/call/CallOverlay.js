import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './callTheme.css';
import './CallOverlay.css';

function MicIcon({ muted }) {
  return (
    <svg className="callCtrlIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        d="M12 14a3 3 0 003-3V5a3 3 0 10-6 0v6a3 3 0 003 3z" />
      <path strokeWidth="2" strokeLinecap="round" d="M19 11a7 7 0 01-14 0" />
      <path strokeWidth="2" strokeLinecap="round" d="M12 19v2" />
      {muted ? <path strokeWidth="2" strokeLinecap="round" d="M2 2l20 20" /> : null}
    </svg>
  );
}

function SpeakerIcon({ on }) {
  return (
    <svg className="callCtrlIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <path strokeWidth="2" strokeLinejoin="round" d="M11 5L6 9H3v6h3l5 4V5z" />
      {on ? (
        <>
          <path strokeWidth="2" strokeLinecap="round" d="M15.5 8.5a5 5 0 010 7" />
          <path strokeWidth="2" strokeLinecap="round" d="M18 6a8 8 0 010 12" />
        </>
      ) : (
        <path strokeWidth="2" strokeLinecap="round" d="M16 9l6 6M22 9l-6 6" />
      )}
    </svg>
  );
}

function PhoneDownIcon() {
  return (
    <svg className="callCtrlIcon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V21c0 .55-.45 1-1 1C9.61 22 2 14.39 2 5c0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
    </svg>
  );
}

function initialsFromName(name, email) {
  const s = (name || email || 'P').trim();
  if (s.includes('@')) return s[0].toUpperCase();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return s.slice(0, 2).toUpperCase();
}

export default function CallOverlay({
  open,
  callPhase,
  partnerName,
  partnerEmail,
  remoteStream,
  onMicToggle,
  onClose,
}) {
  const [muted, setMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  // Hidden audio element to play remote audio (voice call)
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream || null;
    }
  }, [remoteStream]);

  useEffect(() => {
    if (!open) {
      setMuted(false);
      setSpeakerOn(true);
      return undefined;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Propagate mute state to parent hook
  const handleMicToggle = () => {
    const next = !muted;
    setMuted(next);
    onMicToggle?.(next);
  };

  if (!open) return null;

  const label = partnerName || partnerEmail?.split('@')[0] || 'Partner';
  const initials = initialsFromName(partnerName, partnerEmail);
  const isRinging = callPhase === 'calling';

  const node = (
    <div className="callOverlayBackdrop" role="dialog" aria-modal="true" aria-label="Voice call">
      {/* Hidden audio for remote stream playback — VideoCallOverlay handles video */}
      <audio ref={remoteAudioRef} autoPlay playsInline style={{ display: 'none' }} />

      <div className="callOverlayTop">
        <button type="button" className="callOverlayDismiss" onClick={onClose} aria-label="Minimize">↓</button>
      </div>

      <div className="callOverlayCenter">
        <div className="callAvatarWrap">
          <span className="callAvatarPulse" aria-hidden />
          <span className="callAvatarPulse callAvatarPulseDelayed" aria-hidden />
          <div className="callAvatar">{initials}</div>
        </div>
        <p className="callPartnerName">{label}</p>
        <p className={`callStatus ${!isRinging ? 'callStatusConnected' : ''}`}>
          {isRinging ? 'Calling…' : 'Connected'}
        </p>
        {isRinging ? (
          <div className="callLoadingDots" aria-hidden><span /><span /><span /></div>
        ) : null}
        <span className="callKindBadge">Voice</span>
      </div>

      <div className="callOverlayControls">
        <button
          type="button"
          className={`callCtrl ${muted ? 'callCtrlActive' : ''}`}
          onClick={handleMicToggle}
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          <MicIcon muted={muted} />
        </button>
        <button type="button" className="callCtrl callCtrlEnd" onClick={onClose} aria-label="End call">
          <PhoneDownIcon />
        </button>
        <button
          type="button"
          className={`callCtrl ${speakerOn ? '' : 'callCtrlActive'}`}
          onClick={() => setSpeakerOn(s => !s)}
          aria-label={speakerOn ? 'Speaker on' : 'Speaker off'}
        >
          <SpeakerIcon on={speakerOn} />
        </button>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}