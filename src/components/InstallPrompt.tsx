import { useEffect, useState } from 'react';
import { useApp } from '../lib/app';
import { canInstallPrompt, isIOSSafari, isStandalone, markInstallPromptShown, triggerInstallPrompt, wasInstallPromptShown } from '../lib/install';
import { Sheet } from './ui';

type Kind = 'android' | 'ios';

/** Shown once, the first time the main app renders after onboarding (ROADMAP M2.13 #1) — an
 * uninstalled PWA's storage can be evicted under pressure, so getting it onto the Home Screen
 * matters for someone trusting it with their workout history. After that one appearance, Settings
 * keeps a quiet "Install app" row instead of asking again. */
export function InstallPrompt() {
  const { t, settings } = useApp();
  const [kind, setKind] = useState<Kind | null>(null);

  useEffect(() => {
    if (!settings.onboarded || isStandalone()) return;
    let cancelled = false;
    // `beforeinstallprompt` can still be in flight when this runs; a short wait gives Chrome a
    // chance to deliver it before falling back to "nothing to offer" on this browser.
    void (async () => {
      if (await wasInstallPromptShown()) return;
      await new Promise((r) => setTimeout(r, 1000));
      if (cancelled) return;
      if (canInstallPrompt()) setKind('android');
      else if (isIOSSafari(navigator.userAgent)) setKind('ios');
    })();
    return () => { cancelled = true; };
  }, [settings.onboarded]);

  if (!kind) return null;
  const close = () => { setKind(null); void markInstallPromptShown(); };

  return (
    <Sheet onClose={close} label={t('installApp')}>
      <h2 className="h2" style={{ fontSize: 22, marginBottom: 8 }}>{t('installApp')}</h2>
      <p className="muted" style={{ margin: '0 0 16px' }}>{t('installWhy')}</p>
      {kind === 'android' ? (
        <button className="btn" onClick={() => { void triggerInstallPrompt(); close(); }}>{t('installApp')}</button>
      ) : (
        <>
          <p style={{ margin: '0 0 16px' }}>{t('installIosSteps')}</p>
          <button className="btn" onClick={close}>{t('gotIt')}</button>
        </>
      )}
    </Sheet>
  );
}

/** Settings' quiet entry point (ROADMAP M2.13 #1) — same two variants, opened on demand instead of
 * automatically. Renders nothing once installed, and nothing on a browser with neither path (e.g.
 * desktop Firefox) rather than showing iOS instructions that wouldn't apply. */
export function InstallRow() {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  if (isStandalone()) return null;
  const kind: Kind | null = isIOSSafari(navigator.userAgent) ? 'ios' : canInstallPrompt() ? 'android' : null;
  if (!kind) return null;
  return (
    <>
      <button className="between" style={{ width: '100%', alignItems: 'center', padding: '10px 0', border: 0, borderBottom: '1px solid var(--line2)', background: 'none' }} onClick={() => setOpen(true)}>
        <span>{t('installApp')}</span>
      </button>
      {open && (
        <Sheet onClose={() => setOpen(false)} label={t('installApp')}>
          <h2 className="h2" style={{ fontSize: 22, marginBottom: 8 }}>{t('installApp')}</h2>
          <p className="muted" style={{ margin: '0 0 16px' }}>{t('installWhy')}</p>
          {kind === 'android' ? (
            <button className="btn" onClick={() => { void triggerInstallPrompt(); setOpen(false); }}>{t('installApp')}</button>
          ) : (
            <p style={{ margin: 0 }}>{t('installIosSteps')}</p>
          )}
        </Sheet>
      )}
    </>
  );
}
