import type { Item } from './types';

/** After reordering a day's items, clear `group` on any item no longer contiguous with a
 * same-group neighbor (WORKOUT_ENGINE §2.1) — a circuit block is a run of consecutive positions
 * sharing one group id, so a member separated from the run by a move can't stay grouped. */
export function regroupAfterReorder(items: Item[]): Item[] {
  const sorted = [...items].sort((a, b) => a.position - b.position);
  return sorted.map((it, i) => {
    if (!it.group) return it;
    const prevSame = i > 0 && sorted[i - 1].group === it.group;
    const nextSame = i < sorted.length - 1 && sorted[i + 1].group === it.group;
    return prevSame || nextSame ? it : { ...it, group: null };
  });
}

/** Every item in a circuit group shares `sets` (rounds) — WORKOUT_ENGINE §2.1. Changing one
 * changes the whole group. */
export function withGroupSets(items: Item[], itemId: string, sets: number): Item[] {
  const changed = items.find((it) => it.id === itemId);
  if (!changed) return items;
  return items.map((it) => (it.id === itemId || (changed.group && it.group === changed.group) ? { ...it, sets } : it));
}
