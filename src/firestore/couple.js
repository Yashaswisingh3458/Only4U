import { collection, getDocs, query, where } from 'firebase/firestore';

/**
 * Canonical chat/thread id: the `couples` document id (same id used when creating the pair on Join).
 * Do not generate alternate IDs — messages must use this exact value for send + listen.
 */
function timestampToMs(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

function normalizeId(value) {
  return typeof value === 'string' ? value.trim() : '';
}

async function listCoupleCandidates(db, uid, preferredPartnerId = '') {
  const q1 = query(collection(db, 'couples'), where('user1', '==', uid));
  const q2 = query(collection(db, 'couples'), where('user2', '==', uid));
  const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
  const allDocs = [...s1.docs, ...s2.docs];

  if (!allDocs.length) {
    console.warn('[couple] no couples document found for uid', uid);
    return [];
  }

  const preferred = normalizeId(preferredPartnerId);
  return allDocs
    .map(docRef => {
      const data = docRef.data() || {};
      const user1 = normalizeId(data.user1);
      const user2 = normalizeId(data.user2);
      const partnerId = user1 === uid ? user2 : user2 === uid ? user1 : '';
      return {
        docRef,
        data,
        partnerId,
        score: partnerId && preferred && partnerId === preferred ? 1 : 0,
        createdAtMs: timestampToMs(data.createdAt),
      };
    })
    .filter(row => row.partnerId);
}

function pickBestCoupleCandidate(candidates) {
  if (!candidates.length) return null;
  return [...candidates].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
    return b.docRef.id.localeCompare(a.docRef.id);
  })[0];
}

/**
 * Resolve the most likely active couples document for this user.
 * If `preferredPartnerId` is provided, prioritize records tied to that partner.
 */
export async function getCoupleIdFromCouplesCollection(db, uid, preferredPartnerId = '') {
  if (!uid) {
    console.error('[couple] getCoupleId called without uid');
    return null;
  }

  try {
    const candidates = await listCoupleCandidates(db, uid, preferredPartnerId);
    if (!candidates.length) {
      console.warn('[couple] couples docs found, but none include a valid partner', { uid });
      return null;
    }

    const winner = pickBestCoupleCandidate(candidates);
    const docRef = winner.docRef;
    const coupleData = docRef.data();
    const id = docRef.id;
    console.log('[couple] resolution success:', {
      coupleId: id,
      user1: coupleData?.user1,
      user2: coupleData?.user2,
      currentUid: uid,
      preferredPartnerId: normalizeId(preferredPartnerId),
      resolvedPartnerId: winner.partnerId,
      candidateCount: candidates.length,
    });
    return id;
  } catch (err) {
    console.error('[couple] resolution failed:', err);
    throw err;
  }
}

export async function getPartnerIdFromCouplesCollection(db, uid, preferredPartnerId = '') {
  if (!uid) return '';

  try {
    const candidates = await listCoupleCandidates(db, uid, preferredPartnerId);
    return pickBestCoupleCandidate(candidates)?.partnerId || '';
  } catch (err) {
    console.error('[couple] partner resolution failed:', err);
    return '';
  }
}

/**
 * Calls collection schema (used by useCallSession.js):
 *
 * calls/{callId}
 *   callerId    : string  — uid of the person who initiated
 *   calleeId    : string  — uid of the person receiving
 *   coupleId    : string  — couples document id
 *   type        : 'voice' | 'video'
 *   status      : 'calling' | 'connected' | 'ended' | 'rejected'
 *   offer       : { sdp: string, type: string }  — WebRTC SDP offer
 *   answer      : { sdp: string, type: string }  — WebRTC SDP answer
 *   createdAt   : Timestamp
 *
 * calls/{callId}/callerCandidates/{id}  — ICE candidates from caller
 * calls/{callId}/calleeCandidates/{id}  — ICE candidates from callee
 *
 * Required Firestore security rules (add to firestore.rules):
 *
 *   match /calls/{callId} {
 *     allow read, write: if request.auth != null;
 *     match /{col}/{id} {
 *       allow read, write: if request.auth != null;
 *     }
 *   }
 */