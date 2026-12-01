import { useEffect } from 'react';
import { HashRouter, Outlet, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './lib/app';
import { ensureProgram } from './lib/db';
import { sweepExpiredActiveWorkout } from './lib/workout/resume';
import { startAutoSync } from './lib/sync';
import { TabBar, Toaster } from './components/ui';
import Today from './screens/Today';
import Preview from './screens/Preview';
import Player from './screens/Player';
import Guide from './screens/Guide';
import Plan from './screens/Plan';
import Learn from './screens/Learn';
import Food from './screens/Food';
import Progress from './screens/Progress';
import Settings from './screens/Settings';
import Onboarding from './screens/Onboarding';

function Tabs() {
  return <div className="shell"><Outlet /><TabBar /></div>;
}

function Routed() {
  const { settings, ready } = useApp();
  useEffect(() => { document.documentElement.lang = settings.lang; }, [settings.lang]);
  if (!ready) return null;
  if (!settings.onboarded) return <Onboarding />;
  return (
    <Routes>
      <Route element={<Tabs />}>
        <Route index element={<Today />} />
        <Route path="plan" element={<Plan />} />
        <Route path="learn" element={<Learn />} />
        <Route path="food" element={<Food />} />
        <Route path="progress" element={<Progress />} />
      </Route>
      <Route path="workout/:dayId/preview" element={<Preview />} />
      <Route path="workout/:dayId" element={<Player />} />
      <Route path="guide/:id" element={<Guide />} />
      <Route path="settings" element={<Settings />} />
      <Route path="*" element={<Today />} />
    </Routes>
  );
}

export default function App() {
  useEffect(() => { void ensureProgram(); void sweepExpiredActiveWorkout(); startAutoSync(); }, []);
  return (
    <AppProvider>
      {/* Hash routes work on any static host without rewrite rules. */}
      <HashRouter><Routed /></HashRouter>
      <Toaster />
    </AppProvider>
  );
}
