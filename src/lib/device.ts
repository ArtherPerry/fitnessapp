let ctx: AudioContext | null = null;

/** Call from a tap so later beeps are allowed. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = ctx ?? new AC();
    void ctx.resume();
  } catch { /* no audio on this device */ }
}

/** End-of-rest / end-of-set tone + vibration (Android). */
export function signal(enabled: boolean) {
  if (!enabled) return;
  try {
    if (ctx) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; g.gain.value = 0.15;
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.25);
    }
  } catch { /* ignore */ }
  try { navigator.vibrate?.(200); } catch { /* ignore */ }
}

/** Short tick for the last 3 seconds of a rest or timed set (WORKOUT_ENGINE §7) — quieter and
 * shorter than the end `signal`, so the two are easy to tell apart. */
export function tick(enabled: boolean) {
  if (!enabled) return;
  try {
    if (ctx) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 660; g.gain.value = 0.08;
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.08);
    }
  } catch { /* ignore */ }
  try { navigator.vibrate?.(30); } catch { /* ignore */ }
}

/** A rep-based set just got logged (UI_DESIGN §6) — shorter and silent (no tone), distinct from
 * `signal()`'s end-of-rest/end-of-timer cue. Fails silently on iOS, which doesn't support vibrate. */
export function vibrateSet() {
  try { navigator.vibrate?.(30); } catch { /* ignore */ }
}

type Sentinel = { release: () => Promise<void>; addEventListener: (t: 'release', cb: () => void) => void };
let lock: Sentinel | null = null;
let wanted = false;
let requesting: Promise<void> | null = null;

/** Concurrent callers (e.g. React StrictMode's dev double effect) share one in-flight request
 * instead of each firing its own — two real sentinels would mean releasing one still leaves the
 * other silently holding the lock. */
function requestLock(): Promise<void> {
  requesting ??= (async () => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } };
      if (!nav.wakeLock) return;
      lock = await nav.wakeLock.request('screen');
      // The system can release the lock itself (e.g. the page was hidden) without us calling
      // keepAwake(false) — null our reference too, or the visibilitychange re-request below would
      // see a stale non-null `lock` and never ask again.
      lock.addEventListener('release', () => { lock = null; });
    } catch { lock = null; }
  })().finally(() => { requesting = null; });
  return requesting;
}

/** Keep the screen on during a workout (Wake Lock API, where supported). Browsers release the lock
 * whenever the page is hidden, so a visibilitychange listener re-requests it on return. */
export async function keepAwake(on: boolean) {
  wanted = on;
  if (on && !lock) await requestLock();
  if (!on && lock) { await lock.release(); lock = null; }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (wanted && document.visibilityState === 'visible' && !lock) void requestLock();
  });
}

/** Ask the browser not to evict our IndexedDB data under storage pressure — best-effort, not
 * supported everywhere. Call once, right after onboarding (ROADMAP M1.10 #1). */
export async function requestPersistentStorage(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}
/** Whether storage is currently persisted — re-checked live on Settings, since the browser can
 * grant it later (or the app can be reinstalled) without another `persist()` call. */
export async function isStoragePersisted(): Promise<boolean> {
  try { return (await navigator.storage?.persisted?.()) ?? false; } catch { return false; }
}

export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
