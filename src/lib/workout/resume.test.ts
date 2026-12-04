import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { activeWorkoutRow, anyLogged, closeActiveWorkout, closeOutcome, getActiveWorkout, isFinishedRow, resumeAge } from './resume';
import { FirstRepDB, save, useDatabase, db } from '../db';
import type { WorkoutState } from './types';
import type { Session } from '../types';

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

// Bug: leaving early always closed the session as 'done' once anything was logged — identical to
// a real finish, so it silently advanced the program and counted toward badges/streaks even
// though most of the day was never done (ROADMAP M2.12 #1). 'partial' is a distinct status: the
// program doesn't advance past it and it earns nothing, but what was logged is kept.
describe('closeOutcome', () => {
  it('is partial once anything was logged, abandoned otherwise — never done (only a real finish sets that)', () => {
    expect(closeOutcome(baseState)).toBe('abandoned');
    expect(closeOutcome({ ...baseState, blocks: [{ ...block, done: [{ itemId: 'a', round: 0 }] }] })).toBe('partial');
  });
});

describe('closeActiveWorkout', () => {
  beforeEach(() => { useDatabase(new FirstRepDB('test-' + Math.random())); });

  it('keeps the row for a partial close, so "Finish the rest" can resume the exact state later', async () => {
    const session = await save('sessions', { id: 's1', dayId: 'd1', startedAt: 0, endedAt: null, status: 'active' } as Session);
    const row = { ...baseState, sessionId: session.id, id: 'current' };
    await db.activeWorkout.put(row);
    await closeActiveWorkout(row, 'partial');
    expect(await getActiveWorkout()).toEqual(row);
    expect((await db.sessions.get('s1'))?.status).toBe('partial');
  });

  it('deletes the row for a partial close when keepForResume is false (the >24h sweep)', async () => {
    const session = await save('sessions', { id: 's2', dayId: 'd1', startedAt: 0, endedAt: null, status: 'active' } as Session);
    const row = { ...baseState, sessionId: session.id, id: 'current' };
    await db.activeWorkout.put(row);
    await closeActiveWorkout(row, 'partial', { keepForResume: false });
    expect(await getActiveWorkout()).toBeUndefined();
  });

  it('deletes the row for an abandoned close', async () => {
    const session = await save('sessions', { id: 's3', dayId: 'd1', startedAt: 0, endedAt: null, status: 'active' } as Session);
    const row = { ...baseState, sessionId: session.id, id: 'current' };
    await db.activeWorkout.put(row);
    await closeActiveWorkout(row, 'abandoned');
    expect(await getActiveWorkout()).toBeUndefined();
    expect((await db.sessions.get('s3'))?.status).toBe('abandoned');
  });
});

// Reload = updateServiceWorker(true) tears down the whole page, including every in-memory React
// and Dexie object — the active workout only survives if it was already written to IndexedDB, not
// just held in memory. A real reload reopens a fresh Dexie connection against the same underlying
// storage, so the truest way to simulate one here is a second FirstRepDB instance by the same name,
// not just re-reading from the same open connection (ROADMAP M2.16 #3).
describe('resume after a reload (ROADMAP M2.16 #3)', () => {
  it('finds the same active workout and session through a brand new Dexie connection', async () => {
    const name = 'test-' + Math.random();
    useDatabase(new FirstRepDB(name));
    const session = await save('sessions', { id: 's4', dayId: 'd1', startedAt: 0, endedAt: null, status: 'active' } as Session);
    const row = { ...baseState, sessionId: session.id, id: 'current', restS: 45 };
    await db.activeWorkout.put(row);

    useDatabase(new FirstRepDB(name)); // simulates the page reloading: a fresh connection, same storage

    expect(await getActiveWorkout()).toEqual(row);
    expect((await db.sessions.get('s4'))?.status).toBe('active');
  });
});
