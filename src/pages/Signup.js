import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

export default function Signup() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await setDoc(
        doc(db, 'users', cred.user.uid),
        { email: cred.user.email ?? email.trim(), mode: '', partnerId: '' },
        { merge: true }
      );
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Signup failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="premiumPageShell">
      <div className="premiumGlassCard">
        <h1 className="premiumTitle">Create account</h1>
        <p className="premiumSubtitle">Sign up with email and password.</p>

        {error ? <div className="premiumError">{error}</div> : null}

        <form onSubmit={onSubmit}>
          <div className="premiumField">
            <label className="premiumLabel" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              className="premiumInput"
              type="email"
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="premiumField">
            <label className="premiumLabel" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              className="premiumInput"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          <button className="premiumBtn" type="submit" disabled={submitting}>
            {submitting ? 'Creating…' : 'Sign up'}
          </button>
        </form>

        <div className="premiumFooter">
          Already have an account? <Link to="/login">Log in</Link>
        </div>
      </div>
    </div>
  );
}
