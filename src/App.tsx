import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { HashRouter, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { AppProvider, useApp } from './lib/app';
import { ensureProgram } from './lib/db';
import { ensureExercisesLoaded } from './lib/exercises';
import { sweepExpiredActiveWorkout } from './lib/workout/resume';
import { isPlayerRoute } from './lib/routes';
import { startAutoSync } from './lib/sync';
import { reloadForUpdate, startUpdateChecks, subscribeUpdateState, type UpdateState } from './lib/updates';
import { InstallPrompt } from './components/InstallPrompt';
import { Skeleton, TabBar, Toaster, toast, toastAction } from './components/ui';
import Today from './screens/Today';
// Only Today loads eagerly — it's the default route. Every other screen is a separate chunk,
// fetched on first navigation there, to keep first-load JS small (ROADMAP M2.8).
const Preview = lazy(() => import('./screens/Preview'));
const Player = lazy(() => import('./screens/Player'));
const Guide = lazy(() => import('./screens/Guide'));
const Plan = lazy(() => import('./screens/Plan'));
const Learn = lazy(() => import('./screens/Learn'));
const Food = lazy(() => import('./screens/Food'));
const Progress = lazy(() => import('./screens/Progress'));
const Settings = lazy(() => import('./screens/Settings'));
const Onboarding = lazy(() => import('./screens/Onboarding'));

/** Screen changes (UI_DESIGN §6): 160 ms fade + 8 px slide, forward from the right (PUSH/REPLACE)
 * or back from the left (POP, e.g. the browser/hardware back button). Keyed by `location.key` so
 * each navigation re-triggers the animation; `prefers-reduced-motion` turns it off globally. */
function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navType = useNavigationType();
  return <div key={location.key} className={navType === 'POP' ? 'nav-back' : 'nav-fwd'}>{children}</div>;
}

function Tabs() {
  return <div className="shell"><PageTransition><Outlet /></PageTransition><TabBar /></div>;
}

function Routed() {
  const { settings, ready } = useApp();
  const [exercisesReady, setExercisesReady] = useState(false);
  useEffect(() => { void ensureExercisesLoaded().then(() => setExercisesReady(true)); }, []);
  useEffect(() => { document.documentElement.lang = settings.lang; }, [settings.lang]);
  if (!ready || !exercisesReady) return null;
  if (!settings.onboarded) return <Suspense fallback={<Skeleton hero rows={2} />}><Onboarding /></Suspense>;
  return (
    <Suspense fallback={<Skeleton hero rows={3} />}>
      <Routes>
        <Route element={<Tabs />}>
          <Route index element={<Today />} />
          <Route path="plan" element={<Plan />} />
          <Route path="learn" element={<Learn />} />
          <Route path="food" element={<Food />} />
          <Route path="progress" element={<Progress />} />
        </Route>
        <Route path="workout/:dayId/preview" element={<PageTransition><Preview /></PageTransition>} />
        <Route path="workout/:dayId" element={<PageTransition><Player /></PageTransition>} />
        <Route path="routine/:routineId/preview" element={<PageTransition><Preview /></PageTransition>} />
        <Route path="routine/:routineId" element={<PageTransition><Player /></PageTransition>} />
        <Route path="guide/:id" element={<PageTransition><Guide /></PageTransition>} />
        <Route path="settings" element={<PageTransition><Settings /></PageTransition>} />
        <Route path="*" element={<Today />} />
      </Routes>
    </Suspense>
  );
}

/** Registers the service worker — once per app load, however many times this component mounts —
 * and holds a "New version ready" toast until the user isn't on the Player screen — reloading
 * mid-workout would lose the in-progress session (ROADMAP M1.10 #2). The registration itself
 * checks for a newer worker right away, every 30 min and on tab focus (ROADMAP M2.16 #2), so this
 * component just reacts to whatever `lib/updates.ts` reports. */
function UpdatePrompt() {
  const { t } = useApp();
  const location = useLocation();
  const [upd, setUpd] = useState<UpdateState>({ needsRefresh: false, offlineReady: false });

  useEffect(() => { startUpdateChecks(); return subscribeUpdateState(setUpd); }, []);
  useEffect(() => { if (upd.offlineReady) toast(t('offlineReady')); }, [upd.offlineReady]);

  useEffect(() => {
    if (!upd.needsRefresh || isPlayerRoute(location.pathname)) return;
    toastAction(t('updateReady'), { label: t('reload'), onClick: reloadForUpdate });
  }, [upd.needsRefresh, location.pathname, t]);

  return null;
}

export default function App() {
  useEffect(() => { void ensureProgram(); void sweepExpiredActiveWorkout(); startAutoSync(); }, []);
  return (
    <AppProvider>
      {/* Hash routes work on any static host without rewrite rules. */}
      <HashRouter><Routed /><UpdatePrompt /><InstallPrompt /></HashRouter>
      <Toaster />
    </AppProvider>
  );
}
