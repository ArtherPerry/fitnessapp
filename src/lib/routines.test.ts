import { describe, expect, it } from 'vitest';
import { routineForDayId, routineToDay } from './routines';
import { ROUTINES } from '../data/routines';
import type { Routine } from '../data/routines';

describe('routineToDay (ROADMAP M2.15 #5)', () => {
  const homeRoutine: Routine = {
    id: 'test-home', name: { en: 'Test home', my: 'Test home' }, kind: 'home', minutes: 20, rest: 45,
    items: [
      { ex: 'bodyweight-squat', sets: 3, reps: [15], group: null },
      { ex: 'jumping-jack', sets: 3, seconds: 30, group: 'c1' },
    ],
  };
  const yogaRoutine: Routine = {
    id: 'test-yoga', name: { en: 'Test yoga', my: 'Test yoga' }, kind: 'yoga', minutes: 10,
    items: [
      { ex: 'childs-pose', seconds: 30 }, // bilateral
      { ex: 'warrior-one', seconds: 30 }, // unilateral
    ],
  };

  it('builds a Day-shaped object with stable, deterministic ids', () => {
    const day1 = routineToDay(homeRoutine);
    const day2 = routineToDay(homeRoutine);
    expect(day1.id).toBe(day2.id);
    expect(day1.items.map((i) => i.id)).toEqual(day2.items.map((i) => i.id));
    expect(new Set(day1.items.map((i) => i.id)).size).toBe(day1.items.length);
  });

  it('carries a home routine\'s rest, sets, reps, seconds and group straight through', () => {
    const day = routineToDay(homeRoutine);
    expect(day.rest).toBe(45);
    expect(day.kind).toBeUndefined();
    expect(day.items[0]).toMatchObject({ exerciseId: 'bodyweight-squat', sets: 3, reps: [15], seconds: null, group: null });
    expect(day.items[1]).toMatchObject({ exerciseId: 'jumping-jack', sets: 3, seconds: 30, group: 'c1' });
  });

  it('marks a yoga routine as kind: "hold" and derives sets from each exercise\'s unilateral flag', () => {
    const day = routineToDay(yogaRoutine);
    expect(day.kind).toBe('hold');
    expect(day.items[0]).toMatchObject({ exerciseId: 'childs-pose', sets: 1, seconds: 30 }); // bilateral
    expect(day.items[1]).toMatchObject({ exerciseId: 'warrior-one', sets: 2, seconds: 30 }); // unilateral -> Left/Right
  });

  it('every item points back at the synthesized day', () => {
    const day = routineToDay(yogaRoutine);
    for (const item of day.items) expect(item.dayId).toBe(day.id);
  });
});

describe('routineForDayId (ROADMAP M2.15 #6)', () => {
  it('finds the routine behind a synthesized routine day id', () => {
    const day = routineToDay(ROUTINES[0]);
    expect(routineForDayId(day.id)).toBe(ROUTINES[0]);
  });

  it('returns undefined for a real gym day id', () => {
    expect(routineForDayId('some-real-day-uuid')).toBeUndefined();
  });
});
