import { describe, expect, it } from 'vitest';
import { regroupAfterReorder, withGroupSets } from './plan';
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
