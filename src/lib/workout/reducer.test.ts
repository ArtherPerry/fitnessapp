import { describe, expect, it } from 'vitest';
import { startWorkout, workoutReducer } from './reducer';
import type { WorkoutDay, WorkoutEvent, WorkoutState } from './types';

const log = (s: WorkoutState, now: number, logId = 'l' + now) => workoutReducer(s, { type: 'LOG', logId, now });
const restDone = (s: WorkoutState, now: number) => workoutReducer(s, { type: 'REST_DONE', now });
const busy = (s: WorkoutState, now: number) => workoutReducer(s, { type: 'BUSY', now });
const dispatch = (s: WorkoutState, event: WorkoutEvent) => workoutReducer(s, event);

/** Warm-up + two straight blocks of 3 sets each. */
function straightDay(): WorkoutDay {
  return {
    id: 'day4', rest: 60,
    items: [
      { id: 'warm', exerciseId: 'warm-up-walk', position: 0, sets: 1, reps: null, seconds: 600, group: null },
      { id: 'a', exerciseId: 'kettlebell-swing', position: 1, sets: 3, reps: [15, 15, 15], seconds: null, group: null },
      { id: 'b', exerciseId: 'db-squat', position: 2, sets: 3, reps: [15, 15, 15], seconds: null, group: null },
    ],
  };
}

/** Two straight blocks followed by a cool-down (static-stretch, last item). */
function dayWithCooldown(): WorkoutDay {
  return {
    id: 'dayCool', rest: 20,
    items: [
      { id: 'a', exerciseId: 'ex-a', position: 0, sets: 2, reps: [10, 10], seconds: null, group: null },
      { id: 'b', exerciseId: 'ex-b', position: 1, sets: 2, reps: [10, 10], seconds: null, group: null },
      { id: 'cool', exerciseId: 'static-stretch', position: 2, sets: 1, reps: null, seconds: 300, group: null },
    ],
  };
}

/** One circuit, 3 exercises, 2 rounds, 10 s day rest. */
function circuitDay(): WorkoutDay {
  return {
    id: 'dayC', rest: 10,
    items: [
      { id: 'A', exerciseId: 'exA', position: 0, sets: 2, reps: [20, 16], seconds: null, group: 'g1' },
      { id: 'B', exerciseId: 'exB', position: 1, sets: 2, reps: [20, 16], seconds: null, group: 'g1' },
      { id: 'C', exerciseId: 'exC', position: 2, sets: 2, reps: [20, 16], seconds: null, group: 'g1' },
    ],
  };
}

const timerDone = (s: WorkoutState, now: number, logId = 'h' + now) => workoutReducer(s, { type: 'TIMER_DONE', logId, now });

/** A yoga routine (ROADMAP M2.15 #3): p1 unilateral (2 rounds = Left/Right), p2 bilateral
 * (1 round), p3 unilateral (2 rounds) — every item its own 'hold' block, `kind: 'hold'`. */
function holdDay(): WorkoutDay {
  return {
    id: 'yoga1', rest: 30, kind: 'hold',
    items: [
      { id: 'p1', exerciseId: 'low-lunge', position: 0, sets: 2, reps: null, seconds: 30, group: null },
      { id: 'p2', exerciseId: 'childs-pose', position: 1, sets: 1, reps: null, seconds: 30, group: null },
      { id: 'p3', exerciseId: 'pigeon-stretch', position: 2, sets: 2, reps: null, seconds: 45, group: null },
    ],
  };
}

describe('workoutReducer (hold blocks, ROADMAP M2.15 #3)', () => {
  it('splits a unilateral pose into Left/Right with a "switchSides" rest between them', () => {
    let s = startWorkout(holdDay(), 'sess', 0);
    expect(s.current).toEqual({ blockId: 'p1', task: { itemId: 'p1', round: 0 } });

    s = timerDone(s, 1000); // Left half done
    expect(s.phase).toBe('rest');
    expect(s.restKind).toBe('switchSides');
    expect(s.restEndsAt).toBe(1000 + 8000);
    expect(s.current).toEqual({ blockId: 'p1', task: { itemId: 'p1', round: 1 } }); // Right queued up
  });

  it('goes straight to the next pose with an 8 s "hold" preview once both sides (or the one side) are done', () => {
    let s = startWorkout(holdDay(), 'sess', 0);
    s = timerDone(s, 1000); // p1 Left
    s = restDone(s, 2000); // switchSides elapses
    s = timerDone(s, 3000); // p1 Right -> p1 fully done, move to p2
    expect(s.phase).toBe('rest');
    expect(s.restKind).toBe('hold');
    expect(s.restEndsAt).toBe(3000 + 8000);
    expect(s.current).toEqual({ blockId: 'p2', task: { itemId: 'p2', round: 0 } });
  });

  it('never splits a bilateral pose (1 round) — it goes directly to the next pose', () => {
    let s = startWorkout(holdDay(), 'sess', 0);
    s = timerDone(s, 1000); s = restDone(s, 2000); s = timerDone(s, 3000); // finish p1
    s = restDone(s, 4000); // hold-preview elapses, current = p2
    s = timerDone(s, 5000); // p2 (bilateral) done -> straight to p3, no switchSides
    expect(s.restKind).toBe('hold');
    expect(s.current).toEqual({ blockId: 'p3', task: { itemId: 'p3', round: 0 } });
  });

  it('pauses and resumes a running hold timer', () => {
    let s = startWorkout(holdDay(), 'sess', 0);
    s = dispatch(s, { type: 'TIMER_START', now: 100 });
    expect(s.timerEndsAt).toBe(100 + 30_000);
    s = dispatch(s, { type: 'TIMER_PAUSE', now: 10_100 }); // 10 s in
    expect(s.timerEndsAt).toBeNull();
    expect(s.timerLeftMs).toBe(20_000);
    s = dispatch(s, { type: 'TIMER_START', now: 20_100 }); // resumes with the remaining time
    expect(s.timerEndsAt).toBe(20_100 + 20_000);
  });

  it('SKIP_TASK skips just the current side/pose and advances to the next one', () => {
    let s = startWorkout(holdDay(), 'sess', 0);
    s = dispatch(s, { type: 'SKIP_TASK', now: 100 }); // skip p1 Left only
    expect(s.blocks.find((b) => b.id === 'p1')!.skipped).toEqual([{ itemId: 'p1', round: 0 }]);
    expect(s.phase).toBe('task'); // a skip never rests
    expect(s.current).toEqual({ blockId: 'p1', task: { itemId: 'p1', round: 1 } }); // Right still due
  });

  it('GO_BACK resumes the previous pose/side as current (done stays, for re-logging in place)', () => {
    let s = startWorkout(holdDay(), 'sess', 0);
    s = timerDone(s, 1000); // p1 Left logged, now resting (switchSides)
    s = dispatch(s, { type: 'GO_BACK', now: 2000 });
    expect(s.blocks.find((b) => b.id === 'p1')!.done).toEqual([{ itemId: 'p1', round: 0 }]);
    expect(s.current).toEqual({ blockId: 'p1', task: { itemId: 'p1', round: 0 } });
    expect(s.phase).toBe('task');
  });

  it('finishes the whole routine once the last pose is done', () => {
    let s = startWorkout(holdDay(), 'sess', 0);
    s = timerDone(s, 1000); s = restDone(s, 2000); s = timerDone(s, 3000); // p1
    s = restDone(s, 4000); s = timerDone(s, 5000); // p2
    s = restDone(s, 6000); s = timerDone(s, 7000); s = restDone(s, 8000); s = timerDone(s, 9000); // p3 L/R
    expect(s.phase).toBe('done');
    expect(s.current).toBeNull();
  });
});

describe('workoutReducer', () => {
  // Test 2
  it('advances a straight block in place for 3 sets, then the next block, with correct rest kinds', () => {
    let s = startWorkout(straightDay(), 'sess', 0);
    expect(s.current).toEqual({ blockId: 'warm', task: { itemId: 'warm', round: 0 } });

    s = log(s, 100); // finishing warm-up never rests
    expect(s.phase).toBe('task');
    expect(s.restEndsAt).toBeNull();
    expect(s.current).toEqual({ blockId: 'a', task: { itemId: 'a', round: 0 } });

    s = log(s, 200); // set 1 of a -> rest, set 2 next
    expect(s.phase).toBe('rest');
    expect(s.restKind).toBe('set');
    expect(s.restEndsAt).toBe(200 + 60_000);
    expect(s.current).toEqual({ blockId: 'a', task: { itemId: 'a', round: 1 } });

    s = restDone(s, 300);
    expect(s.phase).toBe('task');

    s = log(s, 400); // set 2 of a
    s = restDone(s, 500);
    s = log(s, 600); // set 3 of a -> block a finished, block b starts after a rest
    expect(s.phase).toBe('rest');
    expect(s.restKind).toBe('set');
    expect(s.current).toEqual({ blockId: 'b', task: { itemId: 'b', round: 0 } });

    s = restDone(s, 700);
    s = log(s, 800);
    s = restDone(s, 900);
    s = log(s, 1000);
    s = restDone(s, 1100);
    s = log(s, 1200); // last set of the last block -> done, no rest
    expect(s.phase).toBe('done');
    expect(s.current).toBeNull();
    expect(s.restEndsAt).toBeNull();
  });

  // Test 3
  it('runs a circuit A1->B1->C1 with transition rests, then a round rest before A2, reps keyed by round', () => {
    let s = startWorkout(circuitDay(), 'sess', 0);
    expect(s.items.A.reps).toEqual([20, 16]);
    expect(s.current).toEqual({ blockId: 'g1', task: { itemId: 'A', round: 0 } });

    s = log(s, 1000);
    expect(s.restKind).toBe('transition');
    expect(s.restEndsAt).toBe(1000 + 15_000);
    expect(s.current!.task).toEqual({ itemId: 'B', round: 0 });

    s = restDone(s, 2000);
    s = log(s, 3000);
    expect(s.restKind).toBe('transition');
    expect(s.current!.task).toEqual({ itemId: 'C', round: 0 });

    s = restDone(s, 4000);
    s = log(s, 5000); // round 1 complete -> round rest, round 2 starts with A again
    expect(s.restKind).toBe('set');
    expect(s.restEndsAt).toBe(5000 + 10_000);
    expect(s.current!.task).toEqual({ itemId: 'A', round: 1 });

    s = restDone(s, 6000);
    s = log(s, 7000);
    s = restDone(s, 8000);
    s = log(s, 9000);
    s = restDone(s, 10_000);
    s = log(s, 11_000); // C round 2 -> workout finished, no rest after the final task
    expect(s.phase).toBe('done');
    expect(s.restEndsAt).toBeNull();
  });

  // Test 4
  it('BUSY -> later on a straight block moves it to the end of the queue, keeps progress, and returns at the right set', () => {
    let s = startWorkout(straightDay(), 'sess', 0);
    s = log(s, 100); // past warm-up, current = a round 0
    s = log(s, 200); // a round 0 done
    s = restDone(s, 300); // current = a round 1

    s = busy(s, 400);
    expect(s.queue).toEqual(['b', 'a']);
    expect(s.blocks.find((b) => b.id === 'a')!.deferredCount).toBe(1);
    expect(s.blocks.find((b) => b.id === 'a')!.done).toEqual([{ itemId: 'a', round: 0 }]);
    expect(s.current).toEqual({ blockId: 'b', task: { itemId: 'b', round: 0 } });
    expect(s.phase).toBe('task'); // no rest — it's an immediate pivot

    s = log(s, 500);
    s = restDone(s, 600);
    s = log(s, 700);
    s = restDone(s, 800);
    s = log(s, 900); // block b finished -> back to a, at the set it left off on (round 1)
    expect(s.current!.blockId).toBe('a');
    expect(s.current!.task).toEqual({ itemId: 'a', round: 1 });
  });

  // Bug fix: BUSY on a straight block must re-insert before a trailing cool-down, never after it.
  it('BUSY -> later on a straight block re-queues before a trailing cool-down block', () => {
    let s = startWorkout(dayWithCooldown(), 'sess', 0);
    expect(s.queue).toEqual(['a', 'b', 'cool']);
    s = busy(s, 100); // a is busy
    expect(s.queue).toEqual(['b', 'a', 'cool']); // not ['b', 'cool', 'a']
    expect(s.current).toEqual({ blockId: 'b', task: { itemId: 'b', round: 0 } });
  });

  // Test 5
  it('BUSY -> later in a circuit moves the exercise to the end of the round; if already last, skips it and marks deferred', () => {
    let s = startWorkout(circuitDay(), 'sess', 0);
    s = busy(s, 100); // A is busy, B and C still free this round
    expect(s.phase).toBe('task');
    const g1 = () => s.blocks.find((b) => b.id === 'g1')!;
    expect(g1().deferred).toEqual([{ itemId: 'A', round: 0 }]);
    expect(g1().deferredCount).toBe(1);
    expect(s.current!.task).toEqual({ itemId: 'B', round: 0 });

    s = log(s, 200); // B done
    s = restDone(s, 300);
    expect(s.current!.task).toEqual({ itemId: 'C', round: 0 });

    s = log(s, 400); // C done -> only the deferred A is left this round
    s = restDone(s, 500);
    expect(s.current!.task).toEqual({ itemId: 'A', round: 0 });

    s = busy(s, 600); // busy again, and now it's the only one left in the round
    expect(g1().skipped).toEqual([{ itemId: 'A', round: 0 }]);
    expect(g1().deferredCount).toBe(2);
    expect(s.current!.task).toEqual({ itemId: 'A', round: 1 }); // round moves on
    expect(s.phase).toBe('task'); // skip -> no rest
  });

  // Test 6
  it('PICK changes current without reordering the rest of the queue', () => {
    let s = startWorkout(straightDay(), 'sess', 0);
    s = log(s, 100); // current = a
    s = dispatch(s, { type: 'PICK', blockId: 'b', now: 200 });
    expect(s.current).toEqual({ blockId: 'b', task: { itemId: 'b', round: 0 } });
    expect(s.queue).toEqual(['a', 'b']); // unchanged — a just isn't current any more
  });

  // Test 7
  it('SKIP_EXERCISE marks remaining sets skipped so review can show them', () => {
    let s = startWorkout(straightDay(), 'sess', 0);
    s = log(s, 100); // current = a round 0
    s = dispatch(s, { type: 'SKIP_EXERCISE', now: 200 });
    const a = s.blocks.find((b) => b.id === 'a')!;
    expect(a.skipped).toEqual([{ itemId: 'a', round: 0 }, { itemId: 'a', round: 1 }, { itemId: 'a', round: 2 }]);
    expect(a.deferredCount).toBe(0); // a plain skip is not a defer
    expect(s.current).toEqual({ blockId: 'b', task: { itemId: 'b', round: 0 } });
  });

  // Test 8
  it('UNDO restores the task as current and removes it from done', () => {
    let s = startWorkout(straightDay(), 'sess', 0);
    s = log(s, 100); // past warm-up
    s = log(s, 200, 'theLog'); // a round 0 logged
    expect(s.lastLogId).toBe('theLog');
    expect(s.phase).toBe('rest');

    s = dispatch(s, { type: 'UNDO', now: 300 });
    expect(s.blocks.find((b) => b.id === 'a')!.done).toEqual([]);
    expect(s.current).toEqual({ blockId: 'a', task: { itemId: 'a', round: 0 } });
    expect(s.phase).toBe('task');
    expect(s.restEndsAt).toBeNull();
    expect(s.lastLogId).toBeNull();
  });

  // Bug fix: UNDO must be a no-op once the workout is done — otherwise it reopens into 'task' while
  // the DB session (closed by the hook's done-effect) and the deleted activeWorkout row disagree.
  it('UNDO is ignored once the workout is done', () => {
    let s = startWorkout(straightDay(), 'sess', 0);
    s = log(s, 100); s = log(s, 200); s = restDone(s, 300); s = log(s, 400); s = restDone(s, 500); s = log(s, 600);
    s = restDone(s, 700); s = log(s, 800); s = restDone(s, 900); s = log(s, 1000); s = restDone(s, 1100); s = log(s, 1200);
    expect(s.phase).toBe('done');
    expect(s.lastLogId).not.toBeNull();

    const after = dispatch(s, { type: 'UNDO', now: 1300 });
    expect(after).toEqual(s); // unchanged — no-op
  });

  // Test 9
  it('an empty queue goes to review when something was skipped, and to done when nothing was', () => {
    let s = startWorkout(straightDay(), 'sess', 0);
    s = log(s, 100); s = log(s, 200); s = restDone(s, 300); s = log(s, 400); s = restDone(s, 500); s = log(s, 600);
    s = restDone(s, 700); s = log(s, 800); s = restDone(s, 900); s = log(s, 1000); s = restDone(s, 1100); s = log(s, 1200);
    expect(s.phase).toBe('done');

    let r = startWorkout(straightDay(), 'sess', 0);
    r = log(r, 100); // past warm-up
    r = dispatch(r, { type: 'SKIP_EXERCISE', now: 200 }); // skip all of a
    r = dispatch(r, { type: 'SKIP_EXERCISE', now: 300 }); // skip all of b -> queue empty
    expect(r.phase).toBe('review');
  });

  // Test 10
  it('round-trips through JSON for persistence', () => {
    let s = startWorkout(circuitDay(), 'sess', 0);
    s = log(s, 100);
    s = restDone(s, 200);
    s = busy(s, 300);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  // Test 11
  it('never defers warm-up/cool-down and never rests after them or the final task', () => {
    const s0 = startWorkout(straightDay(), 'sess', 0);
    expect(busy(s0, 10)).toEqual(s0); // BUSY on warm-up is a no-op

    let s = s0;
    s = log(s, 100); // warm-up finished -> no rest (asserted in test 2 too)
    expect(s.phase).toBe('task');
    expect(s.restEndsAt).toBeNull();
  });
});
