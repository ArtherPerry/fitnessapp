import { describe, expect, it } from 'vitest';
import { activeWorkoutRow, anyLogged, closeOutcome, isFinishedRow, resumeAge } from './resume';
import type { WorkoutState } from './types';

const H = 60 * 60 * 1000;

const block = { id: 'a', kind: 'straight' as const, itemIds: ['a'], rounds: 3, done: [], skipped: [], deferred: [], deferredCount: 0 };
const baseState: WorkoutState = {
  sessionId: 's', dayId: 'd', blocks: [block], queue: ['a'], current: null, phase: 'task',
  restEndsAt: null, restKind: null, timerEndsAt: null, timerLeftMs: null, swaps: {},
  lastLogId: null, lastLog: null, history: [], painItems: [], restS: 60, items: {}, startedAt: 0, updatedAt: 0,
};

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
  it('is true once any block has a done task, false otherwise', () => {
    expect(anyLogged(baseState)).toBe(false);
    expect(anyLogged({ ...baseState, blocks: [{ ...block, done: [{ itemId: 'a', round: 0 }] }] })).toBe(true);
    expect(anyLogged({ ...baseState, blocks: [{ ...block, skipped: [{ itemId: 'a', round: 0 }] }] })).toBe(false); // skipped isn't logged
  });
});

// Bug: the 300ms debounced persist in useWorkout re-put the activeWorkout row after the
// done-effect had already deleted it, so a finished workout's banner reappeared on Today.
describe('activeWorkoutRow', () => {
  it('is null once the workout is done — there is nothing left to resume', () => {
    expect(activeWorkoutRow({ ...baseState, phase: 'done' })).toBeNull();
  });
  it('mirrors the state (plus id) while still in progress', () => {
    const task = { ...baseState, phase: 'task' as const };
    expect(activeWorkoutRow(task)).toEqual({ ...task, id: 'current' });
  });
});

describe('isFinishedRow', () => {
  it('flags a row whose workout already finished, so Today can ignore and delete it', () => {
    expect(isFinishedRow({ ...baseState, id: 'current', phase: 'done' })).toBe(true);
    expect(isFinishedRow({ ...baseState, id: 'current', phase: 'rest' })).toBe(false);
  });
});

// Bug: leave() always closed the session as 'abandoned', even when sets had already been logged —
// losing the distinction between "left with nothing done" and "left partway through".
describe('closeOutcome', () => {
  it('is done once anything was logged, abandoned otherwise', () => {
    expect(closeOutcome(baseState)).toBe('abandoned');
    expect(closeOutcome({ ...baseState, blocks: [{ ...block, done: [{ itemId: 'a', round: 0 }] }] })).toBe('done');
  });
});
