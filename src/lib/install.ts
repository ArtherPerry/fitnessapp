import { db } from './db';

/** True for Safari on iOS specifically (ROADMAP M2.13 #1) — the one major platform with no
 * `beforeinstallprompt` support, so it needs manual "Share -> Add to Home Screen" instructions
 * instead of a native button. Other iOS browsers (Chrome/Firefox) are WebKit wrappers whose UA
 * still contains "Safari", so they must be excluded explicitly. */
export function isIOSSafari(userAgent: string): boolean {
  const isIOS = /iPhone|iPad|iPod/.test(userAgent);
  const isOtherIOSBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
  const isSafari = /Safari/.test(userAgent);
  return isIOS && isSafari && !isOtherIOSBrowser;
}

/** Already launched from the Home Screen / app drawer, by either signal a browser offers. */
export function isStandalone(): boolean {
  const standaloneMedia = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standaloneMedia || iosStandalone;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
  });
}

/** Whether Chrome/Edge has handed us a native install prompt to show on demand. */
export const canInstallPrompt = (): boolean => deferred != null;

/** Shows the native Android/Chrome install prompt; resolves once the user has answered, or
 * immediately with 'unavailable' if the browser never offered one. */
export async function triggerInstallPrompt(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable';
  const e = deferred;
  deferred = null;
  await e.prompt();
  return (await e.userChoice).outcome;
}

const SHOWN_KEY = 'installPromptShown';
/** Local-only (`meta`), never synced — the one-time prompt is a per-device thing, not part of the
 * user's data. Shown at most once; Settings keeps a quiet entry point after that. */
export async function wasInstallPromptShown(): Promise<boolean> {
  return (await db.meta.get(SHOWN_KEY))?.value === true;
}
export async function markInstallPromptShown(): Promise<void> {
  await db.meta.put({ key: SHOWN_KEY, value: true });
}
