import React, { useMemo, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { useAuth } from '../auth/AuthProvider';

export default function ModeSelection() {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const uid = user?.uid ?? '';
  const email = user?.email ?? '';

  const disabled = useMemo(() => submitting || !uid, [submitting, uid]);

  async function chooseCreateLink() {
    if (!uid || disabled) return;
    setSubmitting(true);
    setError('');

    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          email,
          mode: 'partner',
        },
        { merge: true }
      );
      await refreshProfile();

      navigate('/invite', { replace: true });
    } catch (err) {
      setError(err?.message || 'Could not save your selection.');
      setSubmitting(false);
    }
  }

  return (
    <div className="premiumPageShell premiumModeShell">
      <div className="premiumModeAura premiumModeAura--left" aria-hidden />
      <div className="premiumModeAura premiumModeAura--right" aria-hidden />
      <div className="premiumGlassCard premiumGlassCard--wide premiumModeCard">
        <span className="premiumModeTagline">Only4U Love Portal</span>
        <h1 className="premiumTitle premiumModeTitle">One link away from your favorite person</h1>
        <p className="premiumSubtitle premiumModeSubtitle">
          Distance fades when hearts stay connected. Create a magical join link or step into the one your partner sent.
        </p>
        <p className="premiumModePoem">
          Two hearts, one spark. One tap, one start. Let your story glow tonight.
        </p>

        <div className="premiumOptionGrid premiumOptionGrid--mode">
          <button
            type="button"
            className="premiumOptionBtn premiumOptionBtn--primary premiumOptionBtn--romantic"
            onClick={chooseCreateLink}
            disabled={disabled}
          >
            <span className="premiumOptionBtnTitle">Create join link</span>
            <span className="premiumOptionBtnSub">Share a private invite with your love</span>
          </button>
          <button
            type="button"
            className="premiumOptionBtn premiumOptionBtn--romanticAlt"
            onClick={() => navigate('/join')}
            disabled={disabled}
          >
            <span className="premiumOptionBtnTitle">Join using link</span>
            <span className="premiumOptionBtnSub">Enter your partner's invite and meet instantly</span>
          </button>
        </div>

        {error ? <div className="premiumError premiumError--below">{error}</div> : null}
      </div>
    </div>
  );
}
