import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import './ChatHeader.css';

function initialsFromPartner(name, email) {
  const s = (name || email || '?').trim();
  if (s.includes('@')) return s[0].toUpperCase();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return s.slice(0, 2).toUpperCase();
}

export default function ChatHeader({
  partnerName,
  partnerEmail,
  partnerOnline = true,
  onVoiceCall,
  onVideoCall,
}) {
  const displayName = useMemo(() => {
    if (partnerName && partnerName.trim()) return partnerName.trim();
    if (partnerEmail) return partnerEmail.split('@')[0];
    return 'Partner';
  }, [partnerName, partnerEmail]);

  const initials = useMemo(() => initialsFromPartner(partnerName, partnerEmail), [partnerName, partnerEmail]);

  return (
    <header className="chatHeaderGlass">
      <div className="chatHeaderSlot chatHeaderSlot--left">
        <Link to="/home" className="chatHeaderBack" aria-label="Back to home">
          <span className="chatHeaderBackIcon" aria-hidden>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" />
            </svg>
          </span>
          <span className="chatHeaderBackLabel">Home</span>
        </Link>
      </div>

      <div className="chatHeaderSlot chatHeaderSlot--center">
        <div className="chatHeaderCenterCluster">
          <div className="chatHeaderAvatar" aria-hidden>
            {initials}
          </div>
          <div className="chatHeaderText">
            <p className="chatHeaderFeature">Chat</p>
            <h1 className="chatHeaderName">{displayName}</h1>
            <div className="chatHeaderStatusRow">
              <span
                className={`chatHeaderDot ${partnerOnline ? 'chatHeaderDotOnline' : 'chatHeaderDotOffline'}`}
                title={partnerOnline ? 'Online' : 'Offline'}
              />
              <span className="chatHeaderStatusLabel">{partnerOnline ? 'Online' : 'Offline'}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="chatHeaderSlot chatHeaderSlot--right">
        <div className="chatHeaderActions">
          <button type="button" className="chatHeaderCallBtn" onClick={onVoiceCall} aria-label="Voice call">
            <span className="chatHeaderCallIcon" aria-hidden>
              📞
            </span>
            <span className="chatHeaderCallText">Voice</span>
          </button>
          <button type="button" className="chatHeaderCallBtn" onClick={onVideoCall} aria-label="Video call">
            <span className="chatHeaderCallIcon" aria-hidden>
              🎥
            </span>
            <span className="chatHeaderCallText">Video</span>
          </button>
        </div>
      </div>
    </header>
  );
}
