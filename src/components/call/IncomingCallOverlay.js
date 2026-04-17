import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import './callTheme.css';
import './IncomingCallOverlay.css';

function AcceptVideoIcon() {
  return (
    <svg className="incomingBtnIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
  );
}

function AcceptVoiceIcon() {
  return (
    <svg className="incomingBtnIcon incomingBtnIconSm" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V21c0 .55-.45 1-1 1C9.61 22 2 14.39 2 5c0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
    </svg>
  );
}

function DeclineIcon() {
  return (
    <svg className="incomingBtnIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden>
      <path strokeLinecap="round" d="M18 6L6 18M6 6l12 12" />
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

export default function IncomingCallOverlay({
  open,
  partnerName,
  partnerEmail,
  onAcceptVideo,
  onAcceptVoice,
  onReject,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const displayName = partnerName?.trim() || partnerEmail?.split('@')[0] || 'Partner';
  const emailLine = partnerEmail?.trim() || null;
  const initials = initialsFromName(partnerName, partnerEmail);

  const node = (
    <div className="incomingRoot" role="dialog" aria-modal="true" aria-label="Incoming call">
      <div className="incomingBackdrop" aria-hidden />
      <div className="incomingPanel">
        <p className="incomingEyebrow">Incoming call</p>

        <div className="incomingRingWrap" aria-hidden>
          <span className="incomingRing" />
          <span className="incomingRing" />
          <span className="incomingRing" />
          <div className="incomingAvatar">{initials}</div>
        </div>

        <div className="incomingRingtone" aria-hidden>
          {[0, 1, 2, 3, 4, 5, 6].map(i => (
            <span key={i} className="incomingRingtoneBar" style={{ animationDelay: `${i * 0.08}s` }} />
          ))}
        </div>

        <h2 className="incomingTitle">{displayName}</h2>
        {emailLine ? (
          <p className="incomingEmail" title={emailLine}>
            {emailLine}
          </p>
        ) : (
          <p className="incomingEmail incomingEmailMuted">Video call</p>
        )}

        <div className="incomingActions">
          <div className="incomingCol">
            <button type="button" className="incomingBtn incomingReject" onClick={onReject} aria-label="Decline call">
              <DeclineIcon />
            </button>
            <span className="incomingColLabel">Decline</span>
          </div>
          <div className="incomingCol incomingColPrimary">
            <button
              type="button"
              className="incomingBtn incomingAccept incomingAcceptVideo"
              onClick={onAcceptVideo}
              aria-label="Answer with video"
            >
              <AcceptVideoIcon />
            </button>
            <span className="incomingColLabel">Accept video</span>
          </div>
          <div className="incomingCol">
            <button
              type="button"
              className="incomingBtn incomingAcceptVoice"
              onClick={onAcceptVoice}
              aria-label="Answer with voice only"
            >
              <AcceptVoiceIcon />
            </button>
            <span className="incomingColLabel">Voice</span>
          </div>
        </div>

        <p className="incomingHint">Ringing… (preview — no audio)</p>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
