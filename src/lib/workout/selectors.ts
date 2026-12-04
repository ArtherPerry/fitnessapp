import { nextTaskForBlock } from './reducer';
import type { Block, BlockKind, TaskRef, WorkoutState } from './types';

/** What the top bar should say for the current task (UI_DESIGN §4 Player). Warm-up/cool-down get
 * no numbers — just the label (M1.8 #4). A straight block's "Exercise n of m" counts only among
 * the other straight blocks, the same way a circuit's round count only counts other circuits —
 * otherwise warm-up, cool-down, and circuits (each really several exercises) would dilute it. */
export type BlockPosition =
  | { kind: 'warmup' }
  | { kind: 'cooldown' }
  | { kind: 'straight'; n: number; m: number }
  | { kind: 'circuit'; circuitNo: number; circuitCount: number; round: number; rounds: number }
  | { kind: 'hold'; n: number; m: number };

export function blockPosition(state: WorkoutState): BlockPosition | null {
  if (!state.current) return null;
  const block = state.blocks.find((b) => b.id === state.current!.blockId);
  if (!block) return null;
  if (block.kind === 'circuit') {
    const circuits = state.blocks.filter((b) => b.kind === 'circuit');
    return { kind: 'circuit', circuitNo: circuits.indexOf(block) + 1, circuitCount: circuits.length, round: state.current.task.round, rounds: block.rounds };
  }
  if (block.kind === 'straight') {
    const straights = state.blocks.filter((b) => b.kind === 'straight');
    return { kind: 'straight', n: straights.indexOf(block) + 1, m: straights.length };
  }
  if (block.kind === 'hold') {
    const holds = state.blocks.filter((b) => b.kind === 'hold');
    return { kind: 'hold', n: holds.indexOf(block) + 1, m: holds.length };
  }
  return { kind: block.kind };
}

/** A block's kind by id — unlike `blockPosition`, looks up any block, not just `state.current`
 * (needed for `lastLog`, which may point at a block the workout has already moved past). */
export const blockKindOf = (state: WorkoutState, blockId: string): BlockKind | undefined =>
  state.blocks.find((b) => b.id === blockId)?.kind;

/** Auto-open the guide before a never-logged exercise's very first set — not warm-up/cool-down,
 * only the first round (later rounds mean it was already shown, or it's being re-rendered after
 * the guide-seen write landed), and never once it's been shown before (M1.9 #1). */
export const shouldAutoOpenGuide = (blockKind: BlockKind, round: number, guideSeen: boolean): boolean =>
  blockKind !== 'warmup' && blockKind !== 'cooldown' && round === 0 && !guideSeen;

/** Done+skipped tasks over every task in the day — the Resume banner's "5 of 9 done". */
export function taskCounts(state: WorkoutState): { done: number; total: number } {
  const total = state.blocks.reduce((a, b) => a + b.itemIds.length * b.rounds, 0);
  const done = state.blocks.reduce((a, b) => a + b.done.length + b.skipped.length, 0);
  return { done, total };
}

/** 0-100 (works the same for circuits and straight blocks). */
export function workoutProgress(state: WorkoutState): number {
  const { done, total } = taskCounts(state);
  return total ? Math.round((done / total) * 100) : 0;
}

export const tasksLeft = (block: Block): number => block.itemIds.length * block.rounds - block.done.length - block.skipped.length;

/** Other blocks still in the queue, previewed as the task you'd land on if you picked them
 * (WORKOUT_ENGINE §4 "do something else now"). The busy block itself is excluded, and so is a
 * trailing cool-down — it's never a real "something else" to jump to early, and offering it masked
 * the fact that nothing else was actually available (the Busy sheet should offer "Skip for today"
 * instead once this list is empty). */
export type BusyCandidate = { blockId: string; itemId: string; round: number; left: number; deferredCount: number };
export function busyCandidates(state: WorkoutState, excludeBlockId: string): BusyCandidate[] {
  return state.queue
    .filter((id) => id !== excludeBlockId)
    .map((id) => state.blocks.find((b) => b.id === id)!)
    .filter((block) => block.kind !== 'warmup' && block.kind !== 'cooldown' && block.kind !== 'hold')
    .map((block) => {
      const next = nextTaskForBlock(block);
      return next ? { blockId: block.id, itemId: next.itemId, round: next.round, left: tasksLeft(block), deferredCount: block.deferredCount } : null;
    })
    .filter((c): c is BusyCandidate => c != null);
}

/** Everything not yet done, grouped by exercise, for the review screen (WORKOUT_ENGINE §4.1).
 * Covers both naturally-skipped work and a block the queue never reached (an early "End" tap).
 * `pain` flags an exercise PAIN stopped — the screen lists those separately, with no "Do now". */
export type ReviewRow = { blockId: string; itemId: string; rounds: TaskRef[]; pain: boolean };
export function reviewRows(state: WorkoutState): ReviewRow[] {
  const rows: ReviewRow[] = [];
  for (const block of state.blocks) {
    for (const itemId of block.itemIds) {
      const rounds: TaskRef[] = [];
      for (let round = 0; round < block.rounds; round++) {
        if (!block.done.some((t) => t.itemId === itemId && t.round === round)) rounds.push({ itemId, round });
      }
      if (rounds.length) rows.push({ blockId: block.id, itemId, rounds, pain: state.painItems.includes(itemId) });
    }
  }
  return rows;
}
