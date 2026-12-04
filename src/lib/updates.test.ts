import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkForUpdatesNow, shouldCheckOnVisibilityChange, shouldShowUpdateBanner } from './updates';

describe('shouldCheckOnVisibilityChange (ROADMAP M2.16 #2)', () => {
  it('checks when the tab becomes visible and the device is online', () => {
    expect(shouldCheckOnVisibilityChange('visible', true)).toBe(true);
  });

  it('does not check while the tab is hidden', () => {
    expect(shouldCheckOnVisibilityChange('hidden', true)).toBe(false);
  });

  it('does not check while offline, even if visible', () => {
    expect(shouldCheckOnVisibilityChange('visible', false)).toBe(false);
  });
});

describe('shouldShowUpdateBanner (ROADMAP M2.16 #3)', () => {
  it('shows once a new version is ready, outside the Player route', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/', later: false })).toBe(true);
  });

  it('stays hidden until a new version is actually ready', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: false, pathname: '/', later: false })).toBe(false);
  });

  it('is held while mid-workout (gym day or routine), even if ready', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/workout/d1', later: false })).toBe(false);
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/routine/home-a', later: false })).toBe(false);
  });

  it('reappears once the workout route is left behind, ready and not dismissed', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/workout/d1/preview', later: false })).toBe(true);
  });

  it('stays hidden after "Later", even outside the Player route', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/', later: true })).toBe(false);
  });
});

/** A fake ServiceWorker, just enough of the EventTarget surface checkForUpdatesNow actually uses. */
function fakeWorker(state: string) {
  const listeners = new Set<() => void>();
  const worker = {
    state,
    addEventListener: (_type: 'statechange', cb: () => void) => { listeners.add(cb); },
    removeEventListener: (_type: 'statechange', cb: () => void) => { listeners.delete(cb); },
    setState(next: string) { worker.state = next; for (const cb of [...listeners]) cb(); },
  };
  return worker;
}

describe('checkForUpdatesNow (ROADMAP M2.16 fix #2 — waits for the install, not just the fetch)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('answers "found" immediately when a worker is already waiting, without calling update()', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const reg = { waiting: {}, installing: null, update };
    await expect(checkForUpdatesNow(reg)).resolves.toBe('found');
    expect(update).not.toHaveBeenCalled();
  });

  it('answers "upToDate" when update() finds nothing installing', async () => {
    const reg = { waiting: null, installing: null, update: vi.fn().mockResolvedValue(undefined) };
    await expect(checkForUpdatesNow(reg)).resolves.toBe('upToDate');
  });

  it('waits for an installing worker to settle, then answers "found" once it becomes waiting', async () => {
    const worker = fakeWorker('installing');
    const reg: { waiting: unknown; installing: typeof worker | null; update: () => Promise<void> } = {
      waiting: null, installing: worker, update: vi.fn().mockResolvedValue(undefined),
    };
    const resultP = checkForUpdatesNow(reg);
    await vi.advanceTimersByTimeAsync(0); // let update() resolve and the statechange listener attach
    // The real browser moves the worker from .installing to .waiting at this same moment.
    reg.installing = null;
    reg.waiting = worker;
    worker.setState('installed');
    await expect(resultP).resolves.toBe('found');
  });

  it('gives up after 20s if the installing worker never settles, answering "upToDate"', async () => {
    const worker = fakeWorker('installing');
    const reg = { waiting: null, installing: worker, update: vi.fn().mockResolvedValue(undefined) };
    const resultP = checkForUpdatesNow(reg);
    await vi.advanceTimersByTimeAsync(20_000);
    await expect(resultP).resolves.toBe('upToDate');
  });
});
