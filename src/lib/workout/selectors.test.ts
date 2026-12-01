import { describe, expect, it } from 'vitest';
import { startWorkout, workoutReducer } from './reducer';
import { blockPosition, workoutProgress } from './selectors';
import type { WorkoutDay } from './types';

function day1(): WorkoutDay {
  const reps3 = (id: string, group: string, position: number) => ({ id, exerciseId: id, position, sets: 3, reps: [20, 16, 12], seconds: null, group });
  return {
    id: 'day1', rest: 30,
    items: [
      { id: 'warm', exerciseId: 'dynamic-stretch', position: 0, sets: 1, reps: null, seconds: 300, group: null },
      reps3('bend-and-lift', 'c1', 1), reps3('dumbbell-swing', 'c1', 2), reps3('lunges', 'c1', 3),
      reps3('squat-press', 'c2', 4), reps3('wood-chop', 'c2', 5), reps3('hay-bailer', 'c2', 6),
    ],
  };
}

function day4(): WorkoutDay {
  return {
    id: 'day4', rest: 60,
    items: [
      { id: 'warm', exerciseId: 'warm-up-walk', position: 0, sets: 1, reps: null, seconds: 600, group: null },
      { id: 'a', exerciseId: 'kettlebell-swing', position: 1, sets: 3, reps: [15, 15, 15], seconds: null, group: null },
      { id: 'b', exerciseId: 'db-squat', position: 2, sets: 3, reps: [15, 15, 15], seconds: null, group: null },
    ],
  };
}

describe('blockPosition', () => {
  it('numbers warm-up as a plain block, and circuits among only the circuit blocks', () => {
    let s = startWorkout(day1(), 'sess', 0);
    expect(blockPosition(s)).toEqual({ kind: 'warmup', n: 1, m: 3 });

    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 });
    expect(blockPosition(s)).toEqual({ kind: 'circuit', circuitNo: 1, circuitCount: 2, round: 0, rounds: 3 });

    // skip straight to the second circuit
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 200 });
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 300 });
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 400 });
    expect(blockPosition(s)).toEqual({ kind: 'circuit', circuitNo: 2, circuitCount: 2, round: 0, rounds: 3 });
  });

  it('numbers straight blocks as Exercise n of m', () => {
    let s = startWorkout(day4(), 'sess', 0);
    expect(blockPosition(s)).toEqual({ kind: 'warmup', n: 1, m: 3 });
    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 });
    expect(blockPosition(s)).toEqual({ kind: 'straight', n: 2, m: 3 });
  });
});

describe('workoutProgress', () => {
  it('is 0 at the start and 100 once every task is done or skipped', () => {
    let s = startWorkout(day4(), 'sess', 0);
    expect(workoutProgress(s)).toBe(0);
    s = workoutReducer(s, { type: 'LOG', logId: 'l1', now: 100 }); // warm-up
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 200 }); // a: 3 tasks
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 300 }); // b: 3 tasks
    expect(s.phase).toBe('review');
    expect(workoutProgress(s)).toBe(100);
  });
});
