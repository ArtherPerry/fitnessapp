import { describe, expect, it } from 'vitest';
import { anyLogged, resumeAge } from './resume';
import type { WorkoutState } from './types';

const H = 60 * 60 * 1000;

describe('resumeAge', () => {
  it('is fresh under 4h, stale from 4h to 24h, expired after 24h', () => {
    const now = 1_000_000_000;
    expect(resumeAge(now - (4 * H - 1), now)).toBe('fresh');
    expect(resumeAge(now - 4 * H, now)).toBe('stale');
    expect(resumeAge(now - (24 * H - 1), now)).toBe('stale');
    expect(resumeAge(now - 24 * H, now)).toBe('expired');
  });
});

describe('anyLogged', () => {
  const block = { id: 'a', kind: 'straight' as const, itemIds: ['a'], rounds: 3, done: [], skipped: [], deferred: [], deferredCount: 0 };
  const state: WorkoutState = {
    sessionId: 's', dayId: 'd', blocks: [block], queue: ['a'], current: null, phase: 'task',
    restEndsAt: null, restKind: null, timerEndsAt: null, timerLeftMs: null, swaps: {},
    lastLogId: null, lastLog: null, history: [], restS: 60, items: {}, startedAt: 0, updatedAt: 0,
  };

  it('is true once any block has a done task, false otherwise', () => {
    expect(anyLogged(state)).toBe(false);
    expect(anyLogged({ ...state, blocks: [{ ...block, done: [{ itemId: 'a', round: 0 }] }] })).toBe(true);
    expect(anyLogged({ ...state, blocks: [{ ...block, skipped: [{ itemId: 'a', round: 0 }] }] })).toBe(false); // skipped isn't logged
  });
});
