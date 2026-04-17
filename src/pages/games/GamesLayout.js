import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import './GamesHub.css';

export default function GamesLayout() {
  const { pathname } = useLocation();
  const atHub = pathname === '/games' || pathname === '/games/';

  return (
    <div className="gamesHubShell">
      <Link to={atHub ? '/home' : '/games'} className="gamesHubBack">
        ← {atHub ? 'Home' : 'Games Hub'}
      </Link>
      <Outlet />
    </div>
  );
}
