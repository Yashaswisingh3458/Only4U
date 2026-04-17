import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import RippleButton from './RippleButton';

export default function GameModal({ open, onClose, title, emoji, children, className = '' }) {
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setActive(true));
      });
      return () => cancelAnimationFrame(id);
    }
    setActive(false);
    const t = window.setTimeout(() => setMounted(false), 340);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`gamesModalRoot ${className} ${active ? 'gamesModalRoot--open' : ''}`.trim()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="games-modal-title"
    >
      <button type="button" className="gamesModalBackdrop" aria-label="Close" onClick={onClose} />
      <div className="gamesModalPanel">
        <header className="gamesModalHeader">
          <div className="gamesModalTitleRow">
            {emoji ? (
              <span className="gamesModalEmoji" aria-hidden>
                {emoji}
              </span>
            ) : null}
            <h2 id="games-modal-title" className="gamesModalTitle">
              {title}
            </h2>
          </div>
          <RippleButton type="button" className="gamesModalClose" onClick={onClose} aria-label="Close game">
            ✕
          </RippleButton>
        </header>
        <div className="gamesModalBody">{children}</div>
      </div>
    </div>,
    document.body
  );
}
