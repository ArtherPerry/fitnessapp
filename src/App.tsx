import { useEffect, useRef, useState } from 'react';
import { HashRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './lib/app';
import { ensureProgram } from './lib/db';
import { sweepExpiredActiveWorkout } from './lib/workout/resume';
import { isPlayerRoute } from './lib/routes';
import { startAutoSync } from './lib/sync';
import { TabBar, Toaster, toast, toastAction } from './components/ui';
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

/** Registers the service worker and holds a "New version ready" toast until the user isn't on the
 * Player screen — reloading mid-workout would lose the in-progress session (ROADMAP M1.10 #2). */
function UpdatePrompt() {
  const { t } = useApp();
  const location = useLocation();
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const updateRef = useRef<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    import('virtual:pwa-register').then(({ registerSW }) => {
      updateRef.current = registerSW({
        immediate: true,
        onNeedRefresh: () => setNeedsRefresh(true),
        onOfflineReady: () => toast(t('offlineReady')),
      });
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!needsRefresh || isPlayerRoute(location.pathname)) return;
    setNeedsRefresh(false);
    toastAction(t('updateReady'), { label: t('reload'), onClick: () => void updateRef.current?.(true) });
  }, [needsRefresh, location.pathname, t]);

  return null;
}

export default function App() {
  useEffect(() => { void ensureProgram(); void sweepExpiredActiveWorkout(); startAutoSync(); }, []);
  return (
    <AppProvider>
      {/* Hash routes work on any static host without rewrite rules. */}
      <HashRouter><Routed /><UpdatePrompt /></HashRouter>
      <Toaster />
    </AppProvider>
  );
}
