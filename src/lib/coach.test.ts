import { describe, expect, it } from 'vitest';
import { cmToFtIn, findLiveLog, firstWeightedSet, fmtItem, foodPlanActive, fromDisplayWeight, ftInToCm, groupLogsByExercise, hasWeightedLog, historyFor, inToCm, isCircuitDay, manualWeightStep, measurementRows, nextDayIndex, programWeek, ratingButtonsReady, resolvedWeightKg, showPortionChecklist, splitMeals, suggestWeight, targetFor, toDisplayWeight } from './coach';
import type { Checkin, Meal, Session, SetLog } from './types';

const log = (setNo: number, reps: number, weightKg: number, rating: SetLog['rating'], sessionId = 's1'): SetLog => ({
  id: `${sessionId}-${setNo}`, updatedAt: 1, sessionId, exerciseId: 'db-squat', setNo, reps, seconds: null, weightKg, rating,
  swappedFrom: null, pain: null, at: 1, itemId: null, round: setNo - 1, blockId: null, skipped: false,
});

describe('schedule', () => {
  it('cycles days by completed sessions', () => {
    expect(nextDayIndex(0, 5)).toBe(0);
    expect(nextDayIndex(4, 5)).toBe(4);
    expect(nextDayIndex(5, 5)).toBe(0);
  });
  it('counts program weeks and caps at the end', () => {
    expect(programWeek(0, 5, 10)).toBe(1);
    expect(programWeek(5, 5, 10)).toBe(2);
    expect(programWeek(99, 5, 10)).toBe(10);
  });
  it('reads per-set targets, repeating the last', () => {
    expect(targetFor({ reps: [20, 16, 12] }, 1)).toBe(16);
    expect(targetFor({ reps: [15] }, 2)).toBe(15);
  });
  it('formats items', () => {
    expect(fmtItem({ sets: 3, reps: [20, 16, 12], seconds: null })).toBe('3 × 20/16/12');
    expect(fmtItem({ sets: 1, reps: null, seconds: 600 })).toBe('10 min');
    expect(fmtItem({ sets: 3, reps: null, seconds: 30 })).toBe('3 × 30 s');
  });
});

describe('weight suggestions', () => {
  const item = { sets: 3, reps: [15] };
  it('asks for a light start the first time', () => {
    expect(suggestWeight(item, 'legs', []).kind).toBe('first');
  });
  it('adds 5 kg on legs when every set hit target and none felt hard', () => {
    const s = suggestWeight(item, 'legs', [[log(1, 15, 6, 'right'), log(2, 15, 6, 'easy'), log(3, 15, 6, 'right')]]);
    expect(s).toMatchObject({ kind: 'up', weightKg: 11 });
  });
  it('moves dumbbells up to the next pair (2 kg)', () => {
    const s = suggestWeight(item, 'legs', [[log(1, 15, 6, 'right'), log(2, 15, 6, 'right'), log(3, 15, 6, 'right')]], 'dumbbell');
    expect(s).toMatchObject({ kind: 'up', weightKg: 8 });
  });
  it('adds 2.5 kg on upper body', () => {
    const s = suggestWeight(item, 'chest', [[log(1, 15, 10, 'right'), log(2, 15, 10, 'right'), log(3, 15, 10, 'right')]]);
    expect(s).toMatchObject({ kind: 'up', weightKg: 12.5 });
  });
  it('repeats when a set missed its target', () => {
    const s = suggestWeight(item, 'legs', [[log(1, 15, 6, 'right'), log(2, 12, 6, 'right'), log(3, 10, 6, 'right')]]);
    expect(s).toMatchObject({ kind: 'same', weightKg: 6 });
  });
  it('steps back after two hard sessions', () => {
    const a = [log(1, 15, 10, 'hard', 'a')], b = [log(1, 15, 10, 'hard', 'b')];
    expect(suggestWeight({ sets: 1, reps: [15] }, 'legs', [a, b])).toMatchObject({ kind: 'down', weightKg: 5 });
  });
});

describe('history', () => {
  it('groups only finished sessions, newest first', () => {
    const sessions: Session[] = [
      { id: 'old', updatedAt: 1, dayId: 'd', startedAt: 1, endedAt: 2, status: 'done' },
      { id: 'new', updatedAt: 1, dayId: 'd', startedAt: 5, endedAt: 6, status: 'done' },
      { id: 'skip', updatedAt: 1, dayId: 'd', startedAt: 9, endedAt: 9, status: 'abandoned' },
    ];
    const logs = [log(1, 15, 6, 'right', 'old'), log(1, 15, 8, 'right', 'new'), log(1, 15, 99, 'right', 'skip')];
    const h = historyFor('db-squat', logs, sessions);
    expect(h.map((x) => x[0].weightKg)).toEqual([8, 6]);
  });

  it('ignores skipped and pain rows — they are not missed sets', () => {
    const sessions: Session[] = [{ id: 's1', updatedAt: 1, dayId: 'd', startedAt: 1, endedAt: 2, status: 'done' }];
    const real = log(1, 15, 6, 'right', 's1');
    const skipped = { ...log(2, 0, 6, null, 's1'), reps: null, skipped: true };
    const painLog = { ...log(3, 0, 6, null, 's1'), reps: null, pain: 'Knee' };
    const h = historyFor('db-squat', [real, skipped, painLog], sessions);
    expect(h).toEqual([[real]]);
  });

  it('a pain/skip row mixed into an otherwise all-hit session does not block a weight increase', () => {
    const sessions: Session[] = [{ id: 's1', updatedAt: 1, dayId: 'd', startedAt: 1, endedAt: 2, status: 'done' }];
    const hit1 = log(1, 15, 6, 'right', 's1');
    const hit2 = log(2, 15, 6, 'right', 's1');
    const painLog = { ...log(3, 0, 6, null, 's1'), reps: null, pain: 'Knee' };
    const h = historyFor('db-squat', [hit1, hit2, painLog], sessions);
    const s = suggestWeight({ sets: 2, reps: [15] }, 'legs', h);
    expect(s).toMatchObject({ kind: 'up', weightKg: 11 });
  });
});

describe('manualWeightStep', () => {
  it('steps dumbbells and kettlebells by 2 kg, everything else by 1 kg', () => {
    expect(manualWeightStep('dumbbell')).toBe(2);
    expect(manualWeightStep('kettlebell')).toBe(2);
    expect(manualWeightStep('barbell')).toBe(1);
    expect(manualWeightStep('machine')).toBe(1);
    expect(manualWeightStep('none')).toBe(1);
  });
});

describe('first weighted set (M1.8 #5)', () => {
  it('is only true for weighted equipment with no suggestion to go on (kind "first")', () => {
    expect(firstWeightedSet(true, 'first')).toBe(true);
    expect(firstWeightedSet(true, 'same')).toBe(false);
    expect(firstWeightedSet(true, 'up')).toBe(false);
    expect(firstWeightedSet(true, 'down')).toBe(false);
    expect(firstWeightedSet(true, undefined)).toBe(false);
    expect(firstWeightedSet(false, 'first')).toBe(false);
  });

  it('keeps the rating buttons enabled unless it is a first-ever weighted set with no weight entered', () => {
    expect(ratingButtonsReady(false, '')).toBe(true); // not weighted equipment, or a suggestion exists
    expect(ratingButtonsReady(true, '')).toBe(false); // first weighted set, nothing entered yet
    expect(ratingButtonsReady(true, 0)).toBe(false); // first weighted set, stepper still at its floor
    expect(ratingButtonsReady(true, 5)).toBe(true); // first weighted set, a real weight was entered
  });

  it('never resolves to weightKg 0 for weighted equipment — treats it as not entered', () => {
    expect(resolvedWeightKg('', true)).toBeNull();
    expect(resolvedWeightKg(0, true)).toBeNull();
    expect(resolvedWeightKg(5, true)).toBe(5);
    expect(resolvedWeightKg('', false)).toBeNull();
    expect(resolvedWeightKg(0, false)).toBe(0); // unweighted equipment (reps/time only) has no "0 kg" problem
  });
});

describe('hasWeightedLog (M1.10 #3)', () => {
  const log = (exerciseId: string, weightKg: number | null, extra: Partial<SetLog> = {}): SetLog =>
    ({ id: `${exerciseId}-${Math.random()}`, updatedAt: 0, sessionId: 's', exerciseId, setNo: 1, reps: 10, seconds: null,
      weightKg, rating: 'right', swappedFrom: null, pain: null, at: 0, itemId: null, round: 0, blockId: null, skipped: false, ...extra });

  it('is false with no logs at all for the exercise', () => {
    expect(hasWeightedLog('squat', [])).toBe(false);
    expect(hasWeightedLog('squat', [log('deadlift', 60)])).toBe(false);
  });

  it('is false when the exercise has only reps logged, no weight', () => {
    expect(hasWeightedLog('squat', [log('squat', null)])).toBe(false);
  });

  it('is true once any log (this session or a past one) has a real weight', () => {
    expect(hasWeightedLog('squat', [log('squat', 40)])).toBe(true);
  });

  it('ignores a soft-deleted log — an undone first set must still count as "never weighed"', () => {
    expect(hasWeightedLog('squat', [log('squat', 40, { deletedAt: Date.now() })])).toBe(false);
  });
});

describe('splitMeals (M1.9 #3)', () => {
  const mealKeys = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
  const baseMeals: Meal[] = mealKeys.map((key, i) => ({ key, time: `0${i}:00`, kcal: 0, protein: 0 }));

  it("defaults a custom plan's meals to the 30/40/10/20 split of the day's targets", () => {
    const out = splitMeals(baseMeals, 2000, 100);
    expect(out.map((m) => [m.key, m.kcal, m.protein])).toEqual([
      ['breakfast', 600, 30],
      ['lunch', 800, 40],
      ['snack', 200, 10],
      ['dinner', 400, 20],
    ]);
  });

  it('keeps each meal key and time unchanged', () => {
    const out = splitMeals(baseMeals, 1500, 124);
    expect(out.map((m) => [m.key, m.time])).toEqual(baseMeals.map((m) => [m.key, m.time]));
  });

  it('sums back to the exact targets for the gym default (1500 kcal, 124 g protein)', () => {
    const out = splitMeals(baseMeals, 1500, 124);
    expect(out.reduce((a, m) => a + m.kcal, 0)).toBe(1500);
    expect(out.reduce((a, m) => a + m.protein, 0)).toBe(124);
  });

  it('can drift by a gram/kcal from the targets due to independent rounding — not a bug, just why the UI checks the sum', () => {
    const out = splitMeals(baseMeals, 1501, 101);
    expect(out.reduce((a, m) => a + m.kcal, 0)).toBe(1500);
    expect(out.reduce((a, m) => a + m.protein, 0)).toBe(100);
  });
});

describe('food plan visibility', () => {
  it('shows targets/water/meals only once a plan is chosen (gym or custom), never for null or off', () => {
    expect(foodPlanActive('gym')).toBe(true);
    expect(foodPlanActive('custom')).toBe(true);
    expect(foodPlanActive('off')).toBe(false);
    expect(foodPlanActive(null)).toBe(false);
  });
  it('shows the portion checklist only in gym mode', () => {
    expect(showPortionChecklist('gym')).toBe(true);
    expect(showPortionChecklist('custom')).toBe(false);
    expect(showPortionChecklist('off')).toBe(false);
    expect(showPortionChecklist(null)).toBe(false);
  });
});

describe('groupLogsByExercise', () => {
  it('groups by exercise, keeping each exercise\'s sets in logged order and exercises in first-seen order', () => {
    const squat1 = log(1, 15, 6, 'right');
    const bench1 = { ...log(1, 10, 20, 'right'), id: 'b1', exerciseId: 'db-bench' };
    const squat2 = log(2, 15, 6, 'right');
    const groups = groupLogsByExercise([squat1, bench1, squat2]);
    expect(groups.map((g) => g.exerciseId)).toEqual(['db-squat', 'db-bench']);
    expect(groups[0].logs).toEqual([squat1, squat2]);
    expect(groups[1].logs).toEqual([bench1]);
  });
});

describe('findLiveLog', () => {
  it('finds the log already covering this task (itemId + round), so GO_BACK then LOG updates it instead of duplicating', () => {
    const a = { ...log(1, 15, 6, 'right'), itemId: 'squat', round: 0 };
    const b = { ...log(2, 15, 6, 'right'), itemId: 'squat', round: 1 };
    expect(findLiveLog([a, b], 'squat', 0)).toBe(a);
    expect(findLiveLog([a, b], 'squat', 2)).toBeUndefined();
  });
});

describe('measurementRows', () => {
  it('always returns all six keys, with nulls when there is no data yet', () => {
    const rows = measurementRows(undefined, undefined);
    expect(rows.map((r) => r.key)).toEqual(['waist', 'hips', 'chest', 'arm', 'thigh', 'neck']);
    expect(rows.every((r) => r.a === null && r.b === null && r.delta === null)).toBe(true);
  });
  it('computes the delta between first and last when both exist and differ', () => {
    const first = { waist: 40, hips: null, chest: null, arm: null, thigh: null } as Checkin;
    const last = { waist: 38, hips: null, chest: null, arm: null, thigh: null } as Checkin;
    const rows = measurementRows(first, last);
    expect(rows.find((r) => r.key === 'waist')).toMatchObject({ a: 40, b: 38, delta: -2 });
  });
});

describe('units', () => {
  it('round-trips pounds', () => {
    expect(toDisplayWeight(fromDisplayWeight(213.1, 'lb'), 'lb')).toBeCloseTo(213.1, 6);
  });
  it('round-trips feet+inches through cm', () => {
    expect(cmToFtIn(ftInToCm(5, 10))).toEqual({ ft: 5, in: 10 });
  });
  it('converts inches to cm', () => {
    expect(inToCm(10)).toBeCloseTo(25.4, 5);
  });
});

describe('isCircuitDay', () => {
  it('is true once any item has a group, false otherwise', () => {
    expect(isCircuitDay([{ group: 'c1' }, { group: null }])).toBe(true);
    expect(isCircuitDay([{ group: null }, { group: null }])).toBe(false);
    expect(isCircuitDay([])).toBe(false);
  });
});
