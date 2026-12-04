import { isPlayerRoute } from './routes';

/** Service worker update lifecycle (ROADMAP M2.16). A single module-level registration — not a
 * React hook — so the update banner (App.tsx) and Settings' "Check for updates" button can both
 * trigger/observe the same check, mirroring ui.tsx's toast singleton pattern. */

export type UpdateState = {
  /** A new SW is installed and waiting — Reload activates it. */
  needsRefresh: boolean;
  offlineReady: boolean;
};

let state: UpdateState = { needsRefresh: false, offlineReady: false };
const listeners = new Set<(s: UpdateState) => void>();
function setState(patch: Partial<UpdateState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l(state);
}

export function subscribeUpdateState(fn: (s: UpdateState) => void): () => void {
  listeners.add(fn);
  fn(state);
  return () => { listeners.delete(fn); };
}

let reg: ServiceWorkerRegistration | undefined;
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;
let started = false;

const THIRTY_MIN = 30 * 60 * 1000;

/** True exactly when a tab just became visible while online — the moment a browser tab or the
 * installed app is actually likely to be looked at again after a deploy happened in the
 * background (ROADMAP M2.16 #2). */
export function shouldCheckOnVisibilityChange(visibilityState: DocumentVisibilityState, online: boolean): boolean {
  return visibilityState === 'visible' && online;
}

/** The update banner shows once a new version is ready, except while on the Player route (leaving
 * mid-workout would lose the in-progress session, ROADMAP M1.10 #2) or after the user has already
 * tapped "Later" this session — reappearing as soon as the workout route is left behind, exactly
 * like the toast it replaces used to (ROADMAP M2.16 #3). */
export function shouldShowUpdateBanner(opts: { needsRefresh: boolean; pathname: string; later: boolean }): boolean {
  return opts.needsRefresh && !opts.later && !isPlayerRoute(opts.pathname);
}

/** Registers the service worker once per app load and starts checking for a newer one: right
 * away, every 30 min, and whenever the tab becomes visible again while online — this is what
 * makes both open browser tabs and the installed app notice a deploy without the user doing
 * anything (ROADMAP M2.16 #2). */
export function startUpdateChecks() {
  if (started) return;
  started = true;
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  void import('virtual:pwa-register').then(({ registerSW }) => {
    updateSW = registerSW({
      immediate: true,
      onNeedRefresh: () => setState({ needsRefresh: true }),
      onOfflineReady: () => setState({ offlineReady: true }),
      onRegisteredSW: (_url, registration) => {
        reg = registration;
        if (!reg) return;
        const check = () => void reg?.update().catch(() => {});
        check();
        setInterval(check, THIRTY_MIN);
        document.addEventListener('visibilitychange', () => {
          if (shouldCheckOnVisibilityChange(document.visibilityState, navigator.onLine)) check();
        });
      },
    });
  }).catch(() => {});
}

type WorkerLike = {
  state: string;
  addEventListener: (type: 'statechange', cb: () => void) => void;
  removeEventListener: (type: 'statechange', cb: () => void) => void;
};
type RegistrationLike = { waiting: unknown; installing: WorkerLike | null; update: () => Promise<unknown> };

/** Waits for an already-installing worker to settle to 'installed' or 'redundant', so a caller
 * that just kicked off `reg.update()` doesn't answer before the browser has decided whether
 * there's really a new version — `reg.update()` itself only resolves once the fetch for a changed
 * `sw.js` completes, well before the resulting install finishes. 20 s is a safety net for a
 * wedged/duplicate worker, not a normal wait: a real install over any real connection settles in
 * well under a second (ROADMAP M2.16 fix #2). */
export function waitForInstallingWorker(installing: WorkerLike | null, timeoutMs = 20_000): Promise<void> {
  if (!installing || installing.state === 'installed' || installing.state === 'redundant') return Promise.resolve();
  return new Promise((resolve) => {
    const onChange = () => {
      if (installing.state !== 'installed' && installing.state !== 'redundant') return;
      clearTimeout(timer);
      installing.removeEventListener('statechange', onChange);
      resolve();
    };
    const timer = setTimeout(() => { installing.removeEventListener('statechange', onChange); resolve(); }, timeoutMs);
    installing.addEventListener('statechange', onChange);
  });
}

/** Settings' "Check for updates" button — resolves 'found' right away if a worker is already
 * waiting, otherwise kicks off `reg.update()` and waits for whatever it finds installing to settle
 * before answering, so the button can't say "up to date" while an update is still mid-install
 * (ROADMAP M2.16 #4, fixed). */
export async function checkForUpdatesNow(registration: RegistrationLike | undefined = reg): Promise<'found' | 'upToDate'> {
  if (!registration) return 'upToDate';
  if (registration.waiting) return 'found';
  await registration.update().catch(() => {});
  await waitForInstallingWorker(registration.installing);
  return registration.waiting ? 'found' : 'upToDate';
}

export const reloadForUpdate = () => void updateSW?.(true);
