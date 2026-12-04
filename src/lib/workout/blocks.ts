import { WARMUP_IDS } from './constants';
import type { Block, BlockKind, WorkoutDay } from './types';

const emptyBlock = (id: string, kind: BlockKind, itemIds: string[], rounds: number): Block => ({
  id, kind, itemIds, rounds, done: [], skipped: [], deferred: [], deferredCount: 0,
});

/** Build the day's blocks from its items, in position order. Pure — see WORKOUT_ENGINE §2. */
export function buildBlocks(day: WorkoutDay): Block[] {
  const items = [...day.items].sort((a, b) => a.position - b.position);
  // A hold routine (ROADMAP M2.15 #3) is one pose after another — no warm-up/circuit detection,
  // since there's nothing to detect it from (no WARMUP_IDS marker, no shared `group`).
  if (day.kind === 'hold') return items.map((it) => emptyBlock(it.id, 'hold', [it.id], it.sets));
  const blocks: Block[] = [];
  const usedGroupIds = new Set<string>();
  let i = 0;
  while (i < items.length) {
    const it = items[i];
    const isFirst = i === 0;
    const isLast = i === items.length - 1;
    if (WARMUP_IDS.has(it.exerciseId) && (isFirst || isLast)) {
      blocks.push(emptyBlock(it.id, isFirst ? 'warmup' : 'cooldown', [it.id], it.sets));
      i += 1;
      continue;
    }
    // A group id reused on a second, non-contiguous run (a plan edit left it that way) would
    // otherwise produce two blocks with the same id — treat the stray run as ungrouped instead.
    if (it.group && !usedGroupIds.has(it.group)) {
      const group = [it];
      let j = i + 1;
      while (j < items.length && items[j].group === it.group) { group.push(items[j]); j += 1; }
      usedGroupIds.add(it.group);
      blocks.push(emptyBlock(it.group, 'circuit', group.map((g) => g.id), it.sets));
      i = j;
      continue;
    }
    blocks.push(emptyBlock(it.id, 'straight', [it.id], it.sets));
    i += 1;
  }
  return blocks;
}
