import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useAuth } from '../auth/AuthProvider';
import { db, auth } from '../firebase';
import './HomeDashboard.css';

function initialsFromPartner(name, email) {
  const s = (name || email || '?').trim();
  if (s.includes('@')) return s[0].toUpperCase();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return s.slice(0, 2).toUpperCase();
}

const accent = c => `homeDashCardAccent homeDashCardAccent${c}`;

export default function HomeDashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const partnerId = profile?.partnerId;
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  useEffect(() => {
    if (!partnerId || typeof partnerId !== 'string' || !partnerId.trim()) {
      setPartnerName('');
      setPartnerEmail('');
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', partnerId.trim()));
        if (cancelled) return;
        const d = snap.exists() ? snap.data() : null;
        setPartnerName(typeof d?.displayName === 'string' ? d.displayName : typeof d?.name === 'string' ? d.name : '');
        setPartnerEmail(typeof d?.email === 'string' ? d.email : '');
      } catch {
        if (!cancelled) {
          setPartnerName('');
          setPartnerEmail('');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [partnerId]);

  const displayName = useMemo(() => {
    if (partnerName?.trim()) return partnerName.trim();
    if (partnerEmail) return partnerEmail.split('@')[0];
    return 'Your partner';
  }, [partnerName, partnerEmail]);

  const initials = useMemo(() => initialsFromPartner(partnerName, partnerEmail), [partnerName, partnerEmail]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut(auth);
      navigate('/login', { replace: true });
    } catch (err) {
      console.error('Logout error:', err);
      alert('Logout failed: ' + (err?.message || 'Unknown error'));
      setLoggingOut(false);
    }
  };

  return (
    <div className="homeDash">
      <header className="homeDashTop">
        <div className="homeDashAvatar" aria-hidden>
          {initials}
        </div>
        <div className="homeDashPartnerMeta">
          <h1 className="homeDashPartnerName">{displayName}</h1>
          {partnerEmail ? (
            <p className="homeDashPartnerEmail">{partnerEmail}</p>
          ) : (
            <p className="homeDashPartnerEmail">Only4U · together</p>
          )}
          <div className="homeDashStatus">
            <span className="homeDashStatusDot" aria-hidden />
            <span>Connected ❤️</span>
          </div>
        </div>
        <button
          type="button"
          className="homeDashLogout"
          onClick={handleLogout}
          disabled={loggingOut}
          aria-label="Logout"
          title="Logout"
        >
          {loggingOut ? '…' : '🚪'}
        </button>
      </header>

      <p className="homeDashDaily">Make today special 💖</p>

      <div className="homeDashCenter">
        <Link to="/chat" className="homeDashCta">
          <span className="homeDashCtaRing" aria-hidden />
          💬 Start Chat
        </Link>
      </div>

      <section className="homeDashGrid" aria-label="Explore together">
        <Link to="/wheel" className="homeDashCard homeDashCard--wheel">
          <span className="homeDashCardIcon homeDashCardIcon--wheel" aria-hidden>
            🎡
          </span>
          <span className="homeDashCardLabel">Spin Wheel</span>
          <span className="homeDashCardSub">Fun surprises</span>
          <span className={accent('Wheel')} aria-hidden />
        </Link>
        <Link to="/games" className="homeDashCard">
          <span className="homeDashCardIcon" aria-hidden>
            🎮
          </span>
          <span className="homeDashCardLabel">Games</span>
          <span className="homeDashCardSub">Play together</span>
          <span className={accent('Games')} aria-hidden />
        </Link>
        <Link to="/moments" className="homeDashCard">
          <span className="homeDashCardIcon" aria-hidden>
            ❤️
          </span>
          <span className="homeDashCardLabel">Moments</span>
          <span className="homeDashCardSub">Your story</span>
          <span className={accent('Moments')} aria-hidden />
        </Link>
        <Link to="/chat" className="homeDashCard">
          <span className="homeDashCardIcon" aria-hidden>
            📞
          </span>
          <span className="homeDashCardLabel">Call</span>
          <span className="homeDashCardSub">Voice &amp; video</span>
          <span className={accent('Call')} aria-hidden />
        </Link>
      </section>

      <p className="homeDashBrand">Only4U</p>

    </div>
  );
}
