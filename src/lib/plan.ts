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

export type PlanRow = { kind: 'single'; item: Item } | { kind: 'circuit'; circuitNo: number; rounds: number; items: Item[] };

/** Groups a day's items for display (Preview, Plan): a contiguous run sharing one group id is one
 * circuit row — "Circuit n · m rounds" with its exercises indented (UI_DESIGN §4, M1.8 #6).
 * Warm-up/cool-down and straight exercises stay plain rows, same as today. */
export function groupedRows(items: Item[]): PlanRow[] {
  const sorted = [...items].sort((a, b) => a.position - b.position);
  const rows: PlanRow[] = [];
  const usedGroupIds = new Set<string>();
  let circuitNo = 0;
  let i = 0;
  while (i < sorted.length) {
    const it = sorted[i];
    if (it.group && !usedGroupIds.has(it.group)) {
      usedGroupIds.add(it.group);
      const group = [it];
      let j = i + 1;
      while (j < sorted.length && sorted[j].group === it.group) { group.push(sorted[j]); j += 1; }
      circuitNo += 1;
      rows.push({ kind: 'circuit', circuitNo, rounds: it.sets, items: group });
      i = j;
      continue;
    }
    rows.push({ kind: 'single', item: it });
    i += 1;
  }
  return rows;
}
