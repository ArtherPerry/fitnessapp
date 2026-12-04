import { describe, expect, it } from 'vitest';
import { buildBlocks } from './blocks';
import type { WorkoutDay } from './types';

const reps3 = (id: string, group: string, position: number): WorkoutDay['items'][number] => ({
  id, exerciseId: id, position, sets: 3, reps: [20, 16, 12], seconds: null, group,
});

function day1(): WorkoutDay {
  return {
    id: 'day1', rest: 30,
    items: [
      { id: 'warmup', exerciseId: 'dynamic-stretch', position: 0, sets: 1, reps: null, seconds: 300, group: null },
      reps3('bend-and-lift', 'c1', 1), reps3('dumbbell-swing', 'c1', 2), reps3('lunges', 'c1', 3),
      reps3('squat-press', 'c2', 4), reps3('wood-chop', 'c2', 5), reps3('hay-bailer', 'c2', 6),
      reps3('chest-press-machine', 'c3', 7), reps3('shoulder-press', 'c3', 8), reps3('lat-pulldown-close', 'c3', 9),
      reps3('low-row', 'c4', 10), reps3('triceps-pushdown', 'c4', 11), reps3('biceps-curl', 'c4', 12),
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

describe('buildBlocks', () => {
  // Test 1 (WORKOUT_ENGINE §9)
  it('groups Day 1 into 4 circuits of 3 and keeps warm-up first', () => {
    const blocks = buildBlocks(day1());
    expect(blocks[0]).toMatchObject({ kind: 'warmup', itemIds: ['warmup'] });
    const circuits = blocks.slice(1);
    expect(circuits).toHaveLength(4);
    for (const c of circuits) {
      expect(c.kind).toBe('circuit');
      expect(c.itemIds).toHaveLength(3);
      expect(c.rounds).toBe(3);
    }
    expect(circuits.map((c) => c.itemIds)).toEqual([
      ['bend-and-lift', 'dumbbell-swing', 'lunges'],
      ['squat-press', 'wood-chop', 'hay-bailer'],
      ['chest-press-machine', 'shoulder-press', 'lat-pulldown-close'],
      ['low-row', 'triceps-pushdown', 'biceps-curl'],
    ]);
  });

  it('keeps Day 4 as straight blocks (open question #2 — Day 3 stays straight too)', () => {
    const blocks = buildBlocks(day4());
    expect(blocks.map((b) => ({ kind: b.kind, itemIds: b.itemIds }))).toEqual([
      { kind: 'warmup', itemIds: ['warm'] },
      { kind: 'straight', itemIds: ['a'] },
      { kind: 'straight', itemIds: ['b'] },
    ]);
  });

  // Bug fix: a plan edit could in principle leave the same group id on two non-contiguous runs
  // (the Plan editor now prevents this going forward — see lib/plan.ts — but buildBlocks must
  // never hand the reducer two Block objects with the same id regardless).
  it('never produces two blocks with the same id when a group is split across non-contiguous positions', () => {
    const day: WorkoutDay = {
      id: 'dSplit', rest: 30,
      items: [
        { id: 'a', exerciseId: 'ex-a', position: 0, sets: 3, reps: [10], seconds: null, group: 'c1' },
        { id: 'b', exerciseId: 'ex-b', position: 1, sets: 3, reps: [10], seconds: null, group: 'c1' },
        { id: 'x', exerciseId: 'ex-x', position: 2, sets: 3, reps: [10], seconds: null, group: null },
        { id: 'c', exerciseId: 'ex-c', position: 3, sets: 3, reps: [10], seconds: null, group: 'c1' }, // stray: same id, separated
      ],
    };
    const blocks = buildBlocks(day);
    const ids = blocks.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length); // no duplicates
    expect(blocks.find((b) => b.id === 'c1')).toMatchObject({ itemIds: ['a', 'b'] });
    expect(blocks.find((b) => b.itemIds[0] === 'c')).toMatchObject({ kind: 'straight', itemIds: ['c'] });
  });

  // ROADMAP M2.15 #3 — a yoga routine's day is entirely 'hold' blocks, one per pose, in order;
  // no warm-up/circuit detection applies even if a group id or a WARMUP_IDS exerciseId is present.
  it('builds a hold block per item, in order, when day.kind is "hold"', () => {
    const day: WorkoutDay = {
      id: 'yoga1', rest: 30, kind: 'hold',
      items: [
        { id: 'p1', exerciseId: 'childs-pose', position: 0, sets: 1, reps: null, seconds: 30, group: null },
        { id: 'p2', exerciseId: 'low-lunge', position: 1, sets: 2, reps: null, seconds: 30, group: 'ignored-group' },
        { id: 'p3', exerciseId: 'dynamic-stretch', position: 2, sets: 1, reps: null, seconds: 30, group: null },
      ],
    };
    const blocks = buildBlocks(day);
    expect(blocks.map((b) => ({ id: b.id, kind: b.kind, itemIds: b.itemIds, rounds: b.rounds }))).toEqual([
      { id: 'p1', kind: 'hold', itemIds: ['p1'], rounds: 1 },
      { id: 'p2', kind: 'hold', itemIds: ['p2'], rounds: 2 },
      { id: 'p3', kind: 'hold', itemIds: ['p3'], rounds: 1 },
    ]);
  });
});
