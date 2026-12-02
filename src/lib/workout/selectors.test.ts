import { describe, expect, it } from 'vitest';
import { startWorkout, workoutReducer } from './reducer';
import { blockKindOf, blockPosition, busyCandidates, reviewRows, shouldAutoOpenGuide, workoutProgress } from './selectors';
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
  it('gives warm-up and cool-down no numbers (M1.8 #4: top bar just says "Warm-up"/"Cool-down")', () => {
    let s = startWorkout(day1(), 'sess', 0);
    expect(blockPosition(s)).toEqual({ kind: 'warmup' });

    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 });
    expect(blockPosition(s)).toEqual({ kind: 'circuit', circuitNo: 1, circuitCount: 2, round: 0, rounds: 3 });

    // skip straight to the second circuit
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 200 });
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 300 });
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 400 });
    expect(blockPosition(s)).toEqual({ kind: 'circuit', circuitNo: 2, circuitCount: 2, round: 0, rounds: 3 });
  });

  it('numbers straight blocks as Exercise n of m, among only the straight blocks', () => {
    let s = startWorkout(day4(), 'sess', 0);
    expect(blockPosition(s)).toEqual({ kind: 'warmup' });
    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 });
    expect(blockPosition(s)).toEqual({ kind: 'straight', n: 1, m: 2 });
  });

  // M1.8 #4 bug fix: "Exercise n of m" used to count every block (including warm-up, cool-down,
  // and each circuit as a single block), so a mixed day misnumbered its straight exercises. It
  // should count only among the straight-kind blocks, which is what a user means by "exercises".
  it('does not let warm-up, a circuit, or cool-down dilute the straight-exercise count', () => {
    const day: WorkoutDay = {
      id: 'mixed', rest: 30,
      items: [
        { id: 'warm', exerciseId: 'dynamic-stretch', position: 0, sets: 1, reps: null, seconds: 300, group: null },
        { id: 'x', exerciseId: 'ex-x', position: 1, sets: 2, reps: [10, 10], seconds: null, group: null },
        { id: 'c1', exerciseId: 'ex-c1', position: 2, sets: 2, reps: [10, 10], seconds: null, group: 'c1' },
        { id: 'c2', exerciseId: 'ex-c2', position: 3, sets: 2, reps: [10, 10], seconds: null, group: 'c1' },
        { id: 'y', exerciseId: 'ex-y', position: 4, sets: 2, reps: [10, 10], seconds: null, group: null },
        { id: 'cool', exerciseId: 'static-stretch', position: 5, sets: 1, reps: null, seconds: 300, group: null },
      ],
    };
    let s = startWorkout(day, 'sess', 0);
    expect(blockPosition(s)).toEqual({ kind: 'warmup' });
    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 }); // past warm-up, current = x
    expect(blockPosition(s)).toEqual({ kind: 'straight', n: 1, m: 2 });
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 200 }); // skip x, current = c1
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 250 }); // skip c1, current = c2
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 300 }); // skip c2, past the circuit, current = y
    expect(blockPosition(s)).toEqual({ kind: 'straight', n: 2, m: 2 });
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 400 }); // current = cool-down
    expect(blockPosition(s)).toEqual({ kind: 'cooldown' });
  });
});

describe('blockKindOf', () => {
  // M1.8 #3: no "Set saved · Undo" toast for warm-up/cool-down logs — Player looks up the block
  // kind for the just-logged task (not `state.current`, which may have already moved on).
  it("finds a logged block's kind by id, including after the workout has moved past it", () => {
    let s = startWorkout(day1(), 'sess', 0);
    const warmupBlockId = s.current!.blockId;
    expect(blockKindOf(s, warmupBlockId)).toBe('warmup');
    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 });
    expect(blockKindOf(s, warmupBlockId)).toBe('warmup');
    expect(blockKindOf(s, s.current!.blockId)).toBe('circuit');
  });

  it('returns undefined for an unknown block id', () => {
    const s = startWorkout(day1(), 'sess', 0);
    expect(blockKindOf(s, 'nope')).toBeUndefined();
  });
});

describe('shouldAutoOpenGuide (M1.9 #1)', () => {
  it('opens before the first round of a straight or circuit exercise never logged before', () => {
    expect(shouldAutoOpenGuide('straight', 0, false)).toBe(true);
    expect(shouldAutoOpenGuide('circuit', 0, false)).toBe(true);
  });
  it('never opens for warm-up or cool-down', () => {
    expect(shouldAutoOpenGuide('warmup', 0, false)).toBe(false);
    expect(shouldAutoOpenGuide('cooldown', 0, false)).toBe(false);
  });
  it('never opens once the guide has already been shown for this exercise', () => {
    expect(shouldAutoOpenGuide('straight', 0, true)).toBe(false);
  });
  it('never opens past the first round, even if never logged (avoids reopening on a later round)', () => {
    expect(shouldAutoOpenGuide('straight', 1, false)).toBe(false);
    expect(shouldAutoOpenGuide('circuit', 2, false)).toBe(false);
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

describe('busyCandidates', () => {
  it('previews the other queued blocks, excluding the busy one', () => {
    let s = startWorkout(day4(), 'sess', 0);
    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 }); // past warm-up, current = a
    expect(busyCandidates(s, 'a')).toEqual([{ blockId: 'b', itemId: 'b', round: 0, left: 3, deferredCount: 0 }]);
    expect(busyCandidates(s, 'b')).toEqual([{ blockId: 'a', itemId: 'a', round: 0, left: 3, deferredCount: 0 }]);
  });

  // Bug fix: a trailing cool-down block isn't a real "do something else" destination — offering it
  // hid the fact that there was really nothing else to do (the Busy sheet should fall back to
  // "Skip for today" instead).
  it('never offers the cool-down block as a destination', () => {
    const day: WorkoutDay = {
      id: 'dayCool', rest: 20,
      items: [
        { id: 'a', exerciseId: 'ex-a', position: 0, sets: 2, reps: [10, 10], seconds: null, group: null },
        { id: 'cool', exerciseId: 'static-stretch', position: 1, sets: 1, reps: null, seconds: 300, group: null },
      ],
    };
    const s = startWorkout(day, 'sess', 0); // current = a; queue = ['a', 'cool']
    expect(busyCandidates(s, 'a')).toEqual([]);
  });
});

describe('reviewRows and the retry composition (DELETE_LOG + PICK)', () => {
  function skippedDay() {
    let s = startWorkout(day4(), 'sess', 0);
    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 }); // warm-up
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 200 }); // a
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 300 }); // b
    return s;
  }

  it('lists every unfinished exercise with its remaining rounds', () => {
    const s = skippedDay();
    expect(s.phase).toBe('review');
    const rows = reviewRows(s);
    expect(rows).toEqual([
      { blockId: 'a', itemId: 'a', rounds: [{ itemId: 'a', round: 0 }, { itemId: 'a', round: 1 }, { itemId: 'a', round: 2 }], pain: false },
      { blockId: 'b', itemId: 'b', rounds: [{ itemId: 'b', round: 0 }, { itemId: 'b', round: 1 }, { itemId: 'b', round: 2 }], pain: false },
    ]);
  });

  // Bug fix: an exercise stopped by PAIN was offered "Do now" like any other skip. It should be
  // flagged separately so the review screen can list it under "Stopped (pain) - ask a trainer"
  // instead, with no "Do now".
  it('flags an exercise stopped by PAIN, as distinct from a plain skip', () => {
    let s = startWorkout(day4(), 'sess', 0);
    s = workoutReducer(s, { type: 'LOG', logId: 'l', now: 100 }); // warm-up, current = a
    s = workoutReducer(s, { type: 'PAIN', now: 200 }); // a stopped by pain, current = b
    s = workoutReducer(s, { type: 'SKIP_EXERCISE', now: 300 }); // b plain-skipped
    const rows = reviewRows(s);
    expect(rows.find((r) => r.blockId === 'a')!.pain).toBe(true);
    expect(rows.find((r) => r.blockId === 'b')!.pain).toBe(false);
  });

  it('also lists a block the queue never reached (an early End tap)', () => {
    let s = startWorkout(day4(), 'sess', 0);
    s = workoutReducer(s, { type: 'FINISH_REQUEST', now: 50 }); // nothing done yet, whole queue still ahead
    expect(s.phase).toBe('review');
    const rows = reviewRows(s);
    expect(rows.map((r) => r.blockId)).toEqual(['warm', 'a', 'b']);
  });

  it('"Do now" (DELETE_LOG per round, then PICK) resumes the exercise where it left off', () => {
    const s = skippedDay();
    const row = reviewRows(s).find((r) => r.blockId === 'a')!;
    let next = s;
    for (const task of row.rounds) next = workoutReducer(next, { type: 'DELETE_LOG', blockId: 'a', task, now: 400 });
    next = workoutReducer(next, { type: 'PICK', blockId: 'a', now: 500 });
    expect(next.phase).toBe('task');
    expect(next.current).toEqual({ blockId: 'a', task: { itemId: 'a', round: 0 } });
    expect(next.blocks.find((b) => b.id === 'a')!.skipped).toEqual([]);
    expect(next.queue).toContain('a');
  });

  it('"Do the rest" requeues everything and resumes at the first row', () => {
    const s = skippedDay();
    const rows = reviewRows(s);
    let next = s;
    for (const row of rows) for (const task of row.rounds) next = workoutReducer(next, { type: 'DELETE_LOG', blockId: row.blockId, task, now: 400 });
    next = workoutReducer(next, { type: 'PICK', blockId: rows[0].blockId, now: 500 });
    expect(next.phase).toBe('task');
    expect(next.current).toEqual({ blockId: 'a', task: { itemId: 'a', round: 0 } });
    expect(next.queue).toEqual(['a', 'b']);
  });
});
