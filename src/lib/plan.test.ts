import { describe, expect, it } from 'vitest';
import { groupedRows, regroupAfterReorder, withGroupSets } from './plan';
import type { Item } from './types';

const item = (id: string, position: number, group: string | null, sets = 3): Item => ({
  id, updatedAt: 0, dayId: 'd', position, exerciseId: id, sets, reps: [10], seconds: null, group,
});

describe('regroupAfterReorder', () => {
  it('leaves a contiguous group of 2+ alone', () => {
    const items = [item('a', 0, 'c1'), item('b', 1, 'c1'), item('c', 2, 'c1')];
    expect(regroupAfterReorder(items).map((i) => i.group)).toEqual(['c1', 'c1', 'c1']);
  });

  it('clears the group of an item moved out of its contiguous run, keeping the rest grouped', () => {
    // c (group c1) swapped up past b (no group): c, b, d, e — c is now isolated from d/e.
    const items = [item('c', 0, 'c1'), item('b', 1, null), item('d', 2, 'c1'), item('e', 3, 'c1')];
    const result = regroupAfterReorder(items);
    expect(result.find((i) => i.id === 'c')!.group).toBeNull();
    expect(result.find((i) => i.id === 'd')!.group).toBe('c1');
    expect(result.find((i) => i.id === 'e')!.group).toBe('c1');
  });

  it('clears a lone item whose group has no neighbor at all', () => {
    const items = [item('a', 0, null), item('b', 1, 'c1'), item('c', 2, null)];
    expect(regroupAfterReorder(items).find((i) => i.id === 'b')!.group).toBeNull();
  });
});

describe('groupedRows (M1.8 #6: circuits grouped in Preview/Plan)', () => {
  it('groups a contiguous same-group run into one circuit row, with its rounds and exercises', () => {
    const items = [item('warm', 0, null), item('a', 1, 'c1'), item('b', 2, 'c1'), item('c', 3, 'c1')];
    const rows = groupedRows(items);
    expect(rows).toEqual([
      { kind: 'single', item: items[0] },
      { kind: 'circuit', circuitNo: 1, rounds: 3, items: [items[1], items[2], items[3]] },
    ]);
  });

  it('leaves ungrouped items as plain single rows, interleaved with circuits in position order', () => {
    const items = [item('warm', 0, null), item('a', 1, 'c1'), item('b', 2, 'c1'), item('straight', 3, null), item('cool', 4, null)];
    const rows = groupedRows(items);
    expect(rows.map((r) => r.kind)).toEqual(['single', 'circuit', 'single', 'single']);
  });

  it('numbers multiple circuits in order, among only the circuits', () => {
    const items = [item('a', 0, 'c1'), item('b', 1, 'c1'), item('mid', 2, null), item('c', 3, 'c2'), item('d', 4, 'c2')];
    const rows = groupedRows(items);
    const circuits = rows.filter((r) => r.kind === 'circuit');
    expect(circuits.map((r) => r.circuitNo)).toEqual([1, 2]);
  });
});

describe('withGroupSets', () => {
  it('applies the new set count to every item in the same group', () => {
    const items = [item('a', 0, 'c1', 3), item('b', 1, 'c1', 3), item('c', 2, 'c2', 3)];
    const result = withGroupSets(items, 'a', 4);
    expect(result.find((i) => i.id === 'a')!.sets).toBe(4);
    expect(result.find((i) => i.id === 'b')!.sets).toBe(4); // same group, updated too
    expect(result.find((i) => i.id === 'c')!.sets).toBe(3); // different group, untouched
  });

  it('only touches the item itself when it has no group', () => {
    const items = [item('a', 0, null, 3), item('b', 1, null, 3)];
    const result = withGroupSets(items, 'a', 5);
    expect(result.find((i) => i.id === 'a')!.sets).toBe(5);
    expect(result.find((i) => i.id === 'b')!.sets).toBe(3);
  });
});
