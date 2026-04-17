import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, authPersistenceReady, db } from '../firebase';
import { getPartnerIdFromCouplesCollection } from '../firestore/couple';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshProfile(nextUser) {
    if (!nextUser) {
      setProfile(null);
      return;
    }

    const snap = await getDoc(doc(db, 'users', nextUser.uid));
    const rawProfile = snap.exists() ? snap.data() : null;
    const partnerId = typeof rawProfile?.partnerId === 'string' ? rawProfile.partnerId.trim() : '';

    if (partnerId) {
      setProfile(rawProfile);
      return;
    }

    const resolvedPartnerId = await getPartnerIdFromCouplesCollection(db, nextUser.uid);
    if (!resolvedPartnerId) {
      setProfile(rawProfile);
      return;
    }

    setProfile({
      ...(rawProfile || {}),
      partnerId: resolvedPartnerId,
      mode: rawProfile?.mode || 'partner',
    });
  }

  useEffect(() => {
    let unsub = () => {};
    let cancelled = false;

    void authPersistenceReady.finally(() => {
      if (cancelled) return;
      unsub = onAuthStateChanged(auth, async nextUser => {
        setUser(nextUser);
        setProfile(null);

        if (!nextUser) {
          setLoading(false);
          return;
        }

        try {
          await refreshProfile(nextUser);
        } finally {
          setLoading(false);
        }
      });
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const value = useMemo(
    () => ({ user, profile, loading, refreshProfile: () => refreshProfile(auth.currentUser) }),
    [user, profile, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider />');
  return ctx;
}

