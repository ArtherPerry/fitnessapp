import { describe, expect, it } from 'vitest';
import { ROUTINES } from './routines';
import { BUILT_IN } from '../lib/exercises';

describe('ROUTINES (ROADMAP M2.15 #4)', () => {
  const exerciseIds = new Set(BUILT_IN.map((e) => e.id));

  it('has exactly the 7 built-in routines', () => {
    expect(ROUTINES.map((r) => r.id).sort()).toEqual([
      'home-a', 'home-b', 'home-c', 'yoga-after-gym', 'yoga-evening', 'yoga-mobility', 'yoga-morning',
    ]);
  });

  it('every item exercise id exists in the exercise library', () => {
    for (const routine of ROUTINES) {
      for (const item of routine.items) {
        expect(exerciseIds.has(item.ex), `${routine.id}: ${item.ex}`).toBe(true);
      }
    }
  });

  it('has an English and Burmese name for every routine', () => {
    for (const routine of ROUTINES) {
      expect(routine.name.en, routine.id).toBeTruthy();
      expect(routine.name.my, routine.id).toBeTruthy();
    }
  });

  it('every routine has at least one item and a positive minutes estimate', () => {
    for (const routine of ROUTINES) {
      expect(routine.items.length, routine.id).toBeGreaterThan(0);
      expect(routine.minutes, routine.id).toBeGreaterThan(0);
    }
  });

  it('a yoga routine is all hold items (seconds, no reps/sets); a home routine is all rep items', () => {
    for (const routine of ROUTINES) {
      if (routine.kind === 'yoga') {
        for (const item of routine.items) expect(item.seconds, `${routine.id}: ${item.ex}`).toBeGreaterThan(0);
      } else {
        for (const item of routine.items) expect(item.sets, `${routine.id}: ${item.ex}`).toBeGreaterThan(0);
      }
    }
  });
});
