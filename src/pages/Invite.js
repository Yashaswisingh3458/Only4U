import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { db } from '../firebase';
import { canonicalInviteDocId } from '../firestore/inviteCode';
import { getPartnerIdFromCouplesCollection } from '../firestore/couple';

function createRandomInviteCode() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join('');
}

/** Fallback when Clipboard API is unavailable (e.g. some non-secure contexts). */
function copyFromInputEl(el, text) {
  if (!el || !text) return false;
  el.focus({ preventScroll: true });
  if (typeof el.select === 'function') {
    el.select();
  }
  if (typeof el.setSelectionRange === 'function') {
    el.setSelectionRange(0, text.length);
  }
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  }
}

export default function Invite() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const codeInputRef = useRef(null);

  const uid = user?.uid ?? '';
  const uidRef = useRef(uid);
  uidRef.current = uid;
  const canCopy = useMemo(
    () => Boolean(inviteCode) && inviteCode !== 'Generating...',
    [inviteCode]
  );

  useEffect(() => {
    const partnerId = typeof profile?.partnerId === 'string' ? profile.partnerId.trim() : '';
    if (partnerId) {
      navigate('/home', { replace: true });
    }
  }, [navigate, profile?.partnerId]);

  useEffect(() => {
    async function generateInviteCode() {
      if (!uidRef.current) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');
      try {
        for (let attempt = 0; attempt < 12; attempt += 1) {
          const code = createRandomInviteCode();
          const inviteRef = doc(db, 'invites', canonicalInviteDocId(code));
          const existing = await getDoc(inviteRef);
          if (existing.exists()) continue;

          await setDoc(inviteRef, {
            code,
            createdBy: uidRef.current,
            used: false,
            createdAt: serverTimestamp(),
          });

          setInviteCode(code);
          break;
        }
      } catch (err) {
        console.error(err);
        setError(err?.message || 'Failed to create invite code.');
      } finally {
        setLoading(false);
      }
    }

    generateInviteCode();
  }, []);

  useEffect(() => {
    if (!uid) return undefined;

    let cancelled = false;

    async function checkPartnerStatus() {
      const partnerId = await getPartnerIdFromCouplesCollection(db, uid);
      if (cancelled || !partnerId) return;
      await refreshProfile();
    }

    void checkPartnerStatus();
    const intervalId = window.setInterval(() => {
      void checkPartnerStatus();
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [refreshProfile, uid]);

  async function onCopy() {
    if (!canCopy || !inviteCode) return;
    setError('');

    const text = inviteCode;
    const el = codeInputRef.current;

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
      return;
    } catch {
      /* fall through */
    }

    if (copyFromInputEl(el, text)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
      return;
    }

    setError('Could not copy. Select the code above, then copy (Ctrl+C or long-press).');
  }

  return (
    <div className="premiumPageShell">
      <div className="premiumGlassCard premiumGlassCard--wide">
        <h1 className="premiumTitle">Invite</h1>
        <p className="premiumBodyText">Share this code with your partner so they can join you.</p>

        <div className="premiumCodePanel">
          <input
            ref={codeInputRef}
            className="premiumCodeInput"
            type="text"
            readOnly
            aria-label="Invite code"
            value={inviteCode || (loading ? 'Generating...' : '')}
            placeholder={loading ? '' : '—'}
            onFocus={e => {
              const v = e.target.value;
              if (v && v !== 'Generating...') {
                e.target.select();
                e.target.setSelectionRange(0, v.length);
              }
            }}
          />
        </div>

        <div className="premiumBtnRow">
          <button
            type="button"
            className="premiumBtn"
            onClick={onCopy}
            disabled={!canCopy}
            aria-disabled={!canCopy}
          >
            Copy code
          </button>
        </div>

        {copied ? <div className="premiumToastOk">Code copied!</div> : null}
        {error ? <div className="premiumError premiumError--below">{error}</div> : null}
      </div>
    </div>
  );
}
