import React from 'react';
import { Route, Routes } from 'react-router-dom';
import GamesLayout from './GamesLayout';
import GamesInteractiveHub from './GamesInteractiveHub';

export default function GamesHubRouter() {
  return (
    <Routes>
      <Route element={<GamesLayout />}>
        <Route index element={<GamesInteractiveHub />} />
      </Route>
    </Routes>
  );
}
