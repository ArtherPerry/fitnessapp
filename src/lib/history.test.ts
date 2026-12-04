import { describe, expect, it } from 'vitest';
import { bestSet, fmtSessionSets, sessionSummary, sessionsFor, trend } from './history';
import type { Session, SetLog } from './types';

const log = (exerciseId: string, sessionId: string, setNo: number, reps: number | null, weightKg: number | null, extra: Partial<SetLog> = {}): SetLog =>
  ({ id: `${sessionId}-${setNo}`, updatedAt: 1, sessionId, exerciseId, setNo, reps, seconds: null, weightKg, rating: 'right',
    swappedFrom: null, pain: null, at: 1, itemId: null, round: setNo - 1, blockId: null, skipped: false, ...extra });

const session = (id: string, startedAt: number, status: Session['status'] = 'done'): Session =>
  ({ id, updatedAt: 1, dayId: 'd1', startedAt, endedAt: startedAt + 1000, status });

describe('sessionsFor', () => {
  it('returns the most recent n done sessions for the exercise, newest first', () => {
    const sessions = [session('s1', 1000), session('s2', 2000), session('s3', 3000)];
    const logs = [
      log('squat', 's1', 1, 10, 40), log('squat', 's2', 1, 10, 42), log('squat', 's3', 1, 10, 44),
    ];
    const result = sessionsFor('squat', logs, sessions, 2);
    expect(result).toHaveLength(2);
    expect(result.map((r) => r.sessionId)).toEqual(['s3', 's2']);
  });

  it('ignores a different exercise, skipped rows, and pain rows', () => {
    const sessions = [session('s1', 1000)];
    const logs = [
      log('squat', 's1', 1, 10, 40),
      log('deadlift', 's1', 1, 10, 60),
      log('squat', 's1', 2, 0, null, { skipped: true }),
      log('squat', 's1', 3, 0, null, { pain: 'knee' }),
    ];
    const result = sessionsFor('squat', logs, sessions, 5);
    expect(result).toHaveLength(1);
    expect(result[0].sets).toEqual([{ reps: 10, weightKg: 40, rating: 'right' }]);
  });

  it('ignores a session that is not done (active/abandoned), and soft-deleted logs', () => {
    const sessions = [session('s1', 1000, 'active'), session('s2', 2000, 'abandoned'), session('s3', 3000, 'done')];
    const logs = [
      log('squat', 's1', 1, 10, 40), log('squat', 's2', 1, 10, 40),
      log('squat', 's3', 1, 10, 40), log('squat', 's3', 2, 10, 40, { deletedAt: 5 }),
    ];
    const result = sessionsFor('squat', logs, sessions, 5);
    expect(result.map((r) => r.sessionId)).toEqual(['s3']);
    expect(result[0].sets).toHaveLength(1);
  });

  it('sorts each session\'s own sets by set number', () => {
    const sessions = [session('s1', 1000)];
    const logs = [log('squat', 's1', 3, 12, 40), log('squat', 's1', 1, 20, 36), log('squat', 's1', 2, 16, 38)];
    const result = sessionsFor('squat', logs, sessions, 5);
    expect(result[0].sets.map((s) => s.reps)).toEqual([20, 16, 12]);
  });
});

describe('bestSet', () => {
  it('picks the highest weight', () => {
    const sets = [{ reps: 10, weightKg: 40, rating: null }, { reps: 8, weightKg: 45, rating: null }, { reps: 12, weightKg: 42, rating: null }];
    expect(bestSet(sets)).toEqual({ reps: 8, weightKg: 45, rating: null });
  });
  it('breaks a weight tie with the most reps', () => {
    const sets = [{ reps: 8, weightKg: 40, rating: null }, { reps: 12, weightKg: 40, rating: null }];
    expect(bestSet(sets)).toEqual({ reps: 12, weightKg: 40, rating: null });
  });
  it('is null for an empty list, or when nothing has a weight', () => {
    expect(bestSet([])).toBeNull();
    expect(bestSet([{ reps: 10, weightKg: null, rating: null }])).toBeNull();
  });
});

describe('trend', () => {
  const s = (weightKg: number): ReturnType<typeof sessionsFor>[number] =>
    ({ sessionId: 'x', date: '2026-01-01', sets: [{ reps: 10, weightKg, rating: null }] });

  it('is null with fewer than 4 sessions (nothing "3 sessions ago" to compare)', () => {
    expect(trend([s(40), s(40), s(40)])).toBeNull();
  });
  it('is up when the latest best weight beats the one from 3 sessions ago', () => {
    expect(trend([s(45), s(42), s(40), s(40)])).toBe('up');
  });
  it('is down when the latest best weight is lower than 3 sessions ago', () => {
    expect(trend([s(36), s(38), s(40), s(40)])).toBe('down');
  });
  it('is same when they match', () => {
    expect(trend([s(40), s(38), s(36), s(40)])).toBe('same');
  });
});

describe('sessionSummary', () => {
  it('counts exercises, real sets, minutes, and total volume (weight × reps)', () => {
    const s = session('s1', 0);
    const logs = [
      log('squat', 's1', 1, 10, 40), log('squat', 's1', 2, 10, 40),
      log('bench', 's1', 1, 8, 20),
    ];
    const result = sessionSummary({ ...s, endedAt: 60000 }, logs);
    expect(result).toEqual({ exercisesDone: 2, sets: 3, minutes: 1, volumeKg: 10 * 40 + 10 * 40 + 8 * 20 });
  });

  it('ignores setNo 0 (the pain-log convention), skipped sets, pain sets, soft-deleted sets, and a bodyweight set\'s null weight', () => {
    const s = session('s1', 0);
    const logs = [
      log('squat', 's1', 0, null, null),
      log('squat', 's1', 1, 10, 40),
      log('squat', 's1', 2, 10, 40, { skipped: true }),
      log('squat', 's1', 3, 10, 40, { pain: 'knee' }),
      log('squat', 's1', 4, 10, 40, { deletedAt: 5 }),
      log('push-up', 's1', 1, 12, null),
    ];
    const result = sessionSummary({ ...s, endedAt: 60000 }, logs);
    expect(result).toEqual({ exercisesDone: 2, sets: 2, minutes: 1, volumeKg: 400 });
  });

  it('excludes warm-up/cool-down exercises even though they log a normal setNo (ROADMAP M2.14 #5)', () => {
    const s = session('s1', 0);
    const logs = [
      log('dynamic-stretch', 's1', 1, 10, null),
      log('warm-up-walk', 's1', 1, null, null, { seconds: 300 }),
      log('squat', 's1', 1, 10, 40),
      log('static-stretch', 's1', 1, null, null, { seconds: 60 }),
    ];
    const result = sessionSummary({ ...s, endedAt: 60000 }, logs);
    expect(result).toEqual({ exercisesDone: 1, sets: 1, minutes: 1, volumeKg: 400 });
  });

  it('ignores logs from a different session', () => {
    const s = session('s1', 0);
    const logs = [log('squat', 's1', 1, 10, 40), log('squat', 's2', 1, 10, 100)];
    expect(sessionSummary({ ...s, endedAt: 60000 }, logs).volumeKg).toBe(400);
  });

  it('rounds up to at least 1 minute', () => {
    const s = session('s1', 0);
    expect(sessionSummary({ ...s, endedAt: 500 }, []).minutes).toBe(1);
  });
});

describe('fmtSessionSets', () => {
  it('collapses equal reps and one weight into "n × reps @ w kg"', () => {
    expect(fmtSessionSets([{ reps: 16, weightKg: 6, rating: null }, { reps: 16, weightKg: 6, rating: null }, { reps: 16, weightKg: 6, rating: null }]))
      .toBe('3 × 16 @ 6 kg');
  });
  it('joins varying reps with / like fmtItem, still one weight', () => {
    expect(fmtSessionSets([{ reps: 20, weightKg: 6, rating: null }, { reps: 16, weightKg: 6, rating: null }, { reps: 12, weightKg: 6, rating: null }]))
      .toBe('3 × 20/16/12 @ 6 kg');
  });
  it('has no weight suffix for bodyweight sets', () => {
    expect(fmtSessionSets([{ reps: 10, weightKg: null, rating: null }])).toBe('1 × 10');
  });
});
