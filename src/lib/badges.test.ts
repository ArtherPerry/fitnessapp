import { describe, expect, it } from 'vitest';
import { earnedBadges, weeklyStreak } from './badges';
import type { Checkin, Session, SetLog } from './types';

const session = (id: string, startedAt: number, status: Session['status'] = 'done'): Session =>
  ({ id, updatedAt: 1, dayId: 'd1', startedAt, endedAt: startedAt + 1000, status });

const routineSession = (id: string, startedAt: number, routineId: string, status: Session['status'] = 'done'): Session =>
  ({ id, updatedAt: 1, dayId: `routine-${routineId}`, startedAt, endedAt: startedAt + 1000, status, kind: 'routine', routineId });

const log = (exerciseId: string, sessionId: string, setNo: number, reps: number | null, weightKg: number | null, extra: Partial<SetLog> = {}): SetLog =>
  ({ id: `${sessionId}-${exerciseId}-${setNo}`, updatedAt: 1, sessionId, exerciseId, setNo, reps, seconds: null, weightKg, rating: 'right',
    swappedFrom: null, pain: null, at: 1, itemId: null, round: setNo - 1, blockId: null, skipped: false, ...extra });

const checkin = (id: string, date: string): Checkin =>
  ({ id, updatedAt: 1, date, weightKg: 70, waist: null, hips: null, chest: null, arm: null, thigh: null, neck: null });

describe('weeklyStreak', () => {
  // Mon 5, Mon 12, Mon 19 Jan 2026 are real Mondays; "now" falls on Thu 15 Jan (week of the 12th).
  const now = new Date(2026, 0, 15);
  const d = (day: number, hour = 9) => new Date(2026, 0, day, hour).getTime();

  it('is 0 with no done sessions', () => {
    expect(weeklyStreak([], now)).toBe(0);
  });

  it('counts the current week once it has 3+ sessions, and keeps counting full past weeks', () => {
    const sessions = [
      session('a', d(12)), session('b', d(13)), session('c', d(14)), // this week: 3
      session('d', d(5)), session('e', d(6)), session('f', d(7)), // last week: 3
    ];
    expect(weeklyStreak(sessions, now)).toBe(2);
  });

  it('does not break the streak on an in-progress current week under 3, but still counts full past weeks', () => {
    const sessions = [
      session('a', d(12)), session('b', d(13)), // this week: only 2 so far
      session('c', d(5)), session('d', d(6)), session('e', d(7)), // last week: 3
    ];
    expect(weeklyStreak(sessions, now)).toBe(1);
  });

  it('breaks the streak on a past week under 3', () => {
    const sessions = [
      session('a', d(12)), session('b', d(13)), session('c', d(14)), // this week: 3
      session('d', d(5)), // last week: only 1 — breaks it
    ];
    expect(weeklyStreak(sessions, now)).toBe(1);
  });

  it('ignores abandoned/active/partial sessions', () => {
    const sessions = [session('a', d(12), 'active'), session('b', d(13), 'abandoned'), session('c', d(14), 'partial')];
    expect(weeklyStreak(sessions, now)).toBe(0);
  });

  // ROADMAP M2.15 #6: a routine session only counts if it's a home routine or any routine >= 15 min.
  it('does not count a short (<15 min) yoga routine toward the week', () => {
    const sessions = [
      session('a', d(12)), session('b', d(13)), routineSession('c', d(14), 'yoga-after-gym'), // 10 min — not eligible
    ];
    expect(weeklyStreak(sessions, now)).toBe(0);
  });

  it('counts a home routine toward the week regardless of its length', () => {
    const sessions = [session('a', d(12)), session('b', d(13)), routineSession('c', d(14), 'home-c')];
    expect(weeklyStreak(sessions, now)).toBe(1);
  });

  it('counts a long-enough (>=15 min) yoga routine toward the week', () => {
    const sessions = [session('a', d(12)), session('b', d(13)), routineSession('c', d(14), 'yoga-morning')];
    expect(weeklyStreak(sessions, now)).toBe(1);
  });
});

describe('earnedBadges', () => {
  it('awards firstWorkout after one done session', () => {
    const badges = earnedBadges({ sessions: [session('a', 1)], logs: [], checkins: [] });
    expect(badges).toContain('firstWorkout');
  });

  // A workout left early (ROADMAP M2.12 #1) is 'partial', not 'done' — it must earn nothing on
  // its own, even with 10 of them and a weight increase logged across them.
  it('awards nothing for partial sessions, no matter how many or what was logged', () => {
    const partials = Array.from({ length: 10 }, (_, i) => session(`p${i}`, i, 'partial'));
    const logs = [log('squat', 'p0', 1, 10, 40), log('squat', 'p1', 1, 10, 42)];
    const badges = earnedBadges({ sessions: partials, logs, checkins: [] });
    expect(badges).toEqual([]);
  });

  it('does not award firstWorkout with zero done sessions', () => {
    const badges = earnedBadges({ sessions: [session('a', 1, 'abandoned')], logs: [], checkins: [] });
    expect(badges).not.toContain('firstWorkout');
  });

  it('awards tenWorkouts at exactly 10 done sessions, not at 9', () => {
    const nine = Array.from({ length: 9 }, (_, i) => session(`s${i}`, i));
    expect(earnedBadges({ sessions: nine, logs: [], checkins: [] })).not.toContain('tenWorkouts');
    const ten = [...nine, session('s9', 9)];
    expect(earnedBadges({ sessions: ten, logs: [], checkins: [] })).toContain('tenWorkouts');
  });

  it('awards firstFullWeek when one calendar week has 3+ done sessions', () => {
    const d = (day: number) => new Date(2026, 0, day).getTime();
    const sessions = [session('a', d(12)), session('b', d(13)), session('c', d(14))];
    expect(earnedBadges({ sessions, logs: [], checkins: [] })).toContain('firstFullWeek');
  });

  it('does not award firstFullWeek when sessions are spread across weeks', () => {
    const d = (day: number) => new Date(2026, 0, day).getTime();
    const sessions = [session('a', d(12)), session('b', d(19)), session('c', d(26))];
    expect(earnedBadges({ sessions, logs: [], checkins: [] })).not.toContain('firstFullWeek');
  });

  it('awards firstWeightIncrease the first time a later session beats an earlier best for the same exercise', () => {
    const sessions = [session('s1', 1), session('s2', 2)];
    const logs = [log('squat', 's1', 1, 10, 40), log('squat', 's2', 1, 10, 42)];
    expect(earnedBadges({ sessions, logs, checkins: [] })).toContain('firstWeightIncrease');
  });

  it('does not award firstWeightIncrease when weight only stays the same or drops', () => {
    const sessions = [session('s1', 1), session('s2', 2)];
    const logs = [log('squat', 's1', 1, 10, 40), log('squat', 's2', 1, 10, 38)];
    expect(earnedBadges({ sessions, logs, checkins: [] })).not.toContain('firstWeightIncrease');
  });

  it('ignores skipped/pain/soft-deleted logs when checking for a weight increase', () => {
    const sessions = [session('s1', 1), session('s2', 2)];
    const logs = [
      log('squat', 's1', 1, 10, 40),
      log('squat', 's2', 1, 10, 50, { skipped: true }),
      log('squat', 's2', 2, 10, 50, { pain: 'knee' }),
      log('squat', 's2', 3, 10, 50, { deletedAt: 5 }),
    ];
    expect(earnedBadges({ sessions, logs, checkins: [] })).not.toContain('firstWeightIncrease');
  });

  it('awards firstMeasurements once a check-in exists', () => {
    expect(earnedBadges({ sessions: [], logs: [], checkins: [checkin('c1', '2026-01-01')] })).toContain('firstMeasurements');
    expect(earnedBadges({ sessions: [], logs: [], checkins: [] })).not.toContain('firstMeasurements');
  });
});
