import React, { useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { db } from '../firebase';
import { canonicalInviteDocId, normalizeInviteInput } from '../firestore/inviteCode';

/** Prefer canonical doc id; fall back to legacy `invites` docs created with random ids. */
async function resolveInviteRef(nextCode) {
  const canonRef = doc(db, 'invites', canonicalInviteDocId(nextCode));
  const canonSnap = await getDoc(canonRef);
  if (canonSnap.exists()) return canonRef;

  const q = query(collection(db, 'invites'), where('code', '==', nextCode), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return snap.docs[0].ref;
}

function hasPartnerOnProfile(data) {
  const p = data?.partnerId;
  if (p == null) return false;
  return typeof p === 'string' ? p.trim().length > 0 : Boolean(p);
}

export default function Join() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const uid = user?.uid ?? '';
  const alreadyPartnered = Boolean(profile?.partnerId);
  const cleanedCode = useMemo(() => normalizeInviteInput(code), [code]);

  async function onSubmit(e) {
    e.preventDefault();
    if (!uid) return;
    if (alreadyPartnered) {
      setError('You are already connected to a partner.');
      return;
    }

    const nextCode = cleanedCode;
    if (!nextCode) {
      setError('Please enter an invite code.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const inviteRef = await resolveInviteRef(nextCode);
      if (!inviteRef) {
        throw new Error('Invalid invite code.');
      }

      const coupleRef = doc(collection(db, 'couples'));

      await runTransaction(db, async transaction => {
        const inviteSnap = await transaction.get(inviteRef);

        if (!inviteSnap.exists()) {
          throw new Error('Invalid invite code.');
        }

        const inv = inviteSnap.data();
        if (inv.used === true) {
          throw new Error('This invite code has already been used.');
        }

        const createdBy = inv.createdBy;
        if (!createdBy) throw new Error('Invite is missing creator.');
        if (createdBy === uid) throw new Error('You cannot join with your own code.');

        const joinerRef = doc(db, 'users', uid);
        const creatorRef = doc(db, 'users', createdBy);

        const joinerSnap = await transaction.get(joinerRef);
        const creatorSnap = await transaction.get(creatorRef);

        if (hasPartnerOnProfile(joinerSnap.data())) {
          throw new Error('You are already connected to a partner.');
        }
        if (hasPartnerOnProfile(creatorSnap.data())) {
          throw new Error('This invite is no longer valid — the host already has a partner.');
        }

        transaction.update(inviteRef, {
          used: true,
          usedBy: uid,
          usedAt: serverTimestamp(),
        });

        transaction.set(coupleRef, {
          user1: createdBy,
          user2: uid,
          createdAt: serverTimestamp(),
        });

        transaction.set(joinerRef, { mode: 'partner', partnerId: createdBy }, { merge: true });
      });

      await refreshProfile();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Could not join partner.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="premiumPageShell">
      <div className="premiumGlassCard premiumGlassCard--wide">
        <h1 className="premiumTitle">Join with code</h1>
        <p className="premiumSubtitle">Enter the invite code your partner shared with you.</p>

        <form onSubmit={onSubmit}>
          <div className="premiumField premiumField--tightBottom">
            <label className="premiumLabel" htmlFor="join-code">
              Invite code
            </label>
            <input
              id="join-code"
              className="premiumInput premiumInput--mono"
              value={code}
              onChange={e => setCode(e.target.value)}
              placeholder="ABCD-EF12-GH34"
              autoComplete="off"
              inputMode="text"
              spellCheck={false}
              disabled={submitting}
            />
          </div>

          <button className="premiumBtn" type="submit" disabled={submitting}>
            {submitting ? 'Joining…' : 'Join partner'}
          </button>
        </form>

        {error ? <div className="premiumError premiumError--below">{error}</div> : null}
      </div>
    </div>
  );
}
