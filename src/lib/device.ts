let ctx: AudioContext | null = null;

/** Call from a tap so later beeps are allowed. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = ctx ?? new AC();
    void ctx.resume();
  } catch { /* no audio on this device */ }
}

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

type Sentinel = { release: () => Promise<void> };
let lock: Sentinel | null = null;

/** Keep the screen on during a workout (Wake Lock API, where supported). */
export async function keepAwake(on: boolean) {
  try {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } };
    if (on && nav.wakeLock && !lock) lock = await nav.wakeLock.request('screen');
    if (!on && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}

export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
