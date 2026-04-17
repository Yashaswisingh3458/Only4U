import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';

export default function Login() {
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
      await signInWithEmailAndPassword(auth, email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="premiumPageShell">
      <div className="premiumGlassCard">
        <h1 className="premiumTitle">Welcome back</h1>
        <p className="premiumSubtitle">Log in with your email and password.</p>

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
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>

          <button className="premiumBtn" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Log in'}
          </button>
        </form>

        <div className="premiumFooter">
          New here? <Link to="/signup">Create an account</Link>
        </div>
      </div>
    </div>
  );
}
