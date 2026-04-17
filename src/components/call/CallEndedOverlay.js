import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import './callTheme.css';
import './CallEndedOverlay.css';

export default function CallEndedOverlay({ open, partnerName, partnerEmail }) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const label = partnerName || partnerEmail?.split('@')[0] || 'Partner';

  const node = (
    <div className="callEndedRoot" role="dialog" aria-modal="true" aria-live="polite">
      <div className="callEndedCard">
        <span className="callEndedHeart" aria-hidden>
          ✦
        </span>
        <p className="callEndedTitle">Call ended</p>
        <p className="callEndedSub">{label}</p>
        <div className="callEndedBar" aria-hidden />
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
