import './App.css';
import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import FloatingHearts from './components/layout/FloatingHearts';
import PremiumGlobalBg from './components/layout/PremiumGlobalBg';
import Login from './pages/Login';
import Signup from './pages/Signup';
import { useAuth } from './auth/AuthProvider';
import ModeSelection from './pages/ModeSelection';
import Invite from './pages/Invite';
import Match from './pages/Match';
import Join from './pages/Join';
import Chat from './pages/Chat';
import HomeDashboard from './pages/HomeDashboard';
import SpinWheel from './pages/SpinWheel';
import GamesHubRouter from './pages/games';
import Moments from './pages/Moments';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireModeChosen({ children }) {
  const { profile, loading } = useAuth();
  if (loading) return null;
  const mode = profile?.mode ?? '';
  if (mode === '') return <Navigate to="/mode-selection" replace />;
  return children;
}

function hasPartnerId(profile) {
  const pid = profile?.partnerId;
  if (pid == null) return false;
  return typeof pid === 'string' ? pid.trim().length > 0 : Boolean(pid);
}

/** Logged-in home: paired → dashboard, otherwise /mode-selection. */
function LoggedInLanding() {
  const { user, profile } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (hasPartnerId(profile)) return <Navigate to="/home" replace />;
  return <Navigate to="/mode-selection" replace />;
}

/** Paired users only; unpaired → mode selection. (Paired landing is /home, not /chat.) */
function RequirePartner({ children }) {
  const { profile, loading } = useAuth();
  if (loading) return null;
  if (!hasPartnerId(profile)) return <Navigate to="/mode-selection" replace />;
  return children;
}

/** Skip mode picker if already paired (e.g. deep link). */
function ModeSelectionGate({ children }) {
  const { profile, loading } = useAuth();
  if (loading) return null;
  if (hasPartnerId(profile)) return <Navigate to="/home" replace />;
  return children;
}

function App() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="premiumAppWrapper">
        <PremiumGlobalBg />
        <FloatingHearts />
        <div className="appRoot">
          <div className="premiumRoutesMount premiumLoadingShell">
            <div className="premiumLoadingCard">Loading…</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="premiumAppWrapper">
      <PremiumGlobalBg />
      <FloatingHearts />
      <div className="appRoot">
        <div key={location.pathname} className="premiumRoutesMount">
          <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/signup" element={user ? <Navigate to="/" replace /> : <Signup />} />
      <Route
        path="/mode-selection"
        element={
          <RequireAuth>
            <ModeSelectionGate>
              <ModeSelection />
            </ModeSelectionGate>
          </RequireAuth>
        }
      />
      <Route
        path="/invite"
        element={
          <RequireAuth>
            <RequireModeChosen>
              <Invite />
            </RequireModeChosen>
          </RequireAuth>
        }
      />
      <Route
        path="/join"
        element={
          <RequireAuth>
            <Join />
          </RequireAuth>
        }
      />
      <Route
        path="/match"
        element={
          <RequireAuth>
            <RequireModeChosen>
              <Match />
            </RequireModeChosen>
          </RequireAuth>
        }
      />
      <Route
        path="/chat"
        element={
          <RequireAuth>
            <RequirePartner>
              <Chat />
            </RequirePartner>
          </RequireAuth>
        }
      />
      <Route
        path="/home"
        element={
          <RequireAuth>
            <RequirePartner>
              <HomeDashboard />
            </RequirePartner>
          </RequireAuth>
        }
      />
      <Route
        path="/wheel"
        element={
          <RequireAuth>
            <RequirePartner>
              <SpinWheel />
            </RequirePartner>
          </RequireAuth>
        }
      />
      <Route
        path="/games/*"
        element={
          <RequireAuth>
            <RequirePartner>
              <GamesHubRouter />
            </RequirePartner>
          </RequireAuth>
        }
      />
      <Route
        path="/moments"
        element={
          <RequireAuth>
            <RequirePartner>
              <Moments />
            </RequirePartner>
          </RequireAuth>
        }
      />
      <Route path="/" element={user ? <LoggedInLanding /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

export default App;
