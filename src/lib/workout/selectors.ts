import type { WorkoutState } from './types';

/** What the top bar should say for the current task (UI_DESIGN §4 Player). */
export type BlockPosition =
  | { kind: 'warmup' | 'cooldown' | 'straight'; n: number; m: number }
  | { kind: 'circuit'; circuitNo: number; circuitCount: number; round: number; rounds: number };

export function blockPosition(state: WorkoutState): BlockPosition | null {
  if (!state.current) return null;
  const block = state.blocks.find((b) => b.id === state.current!.blockId);
  if (!block) return null;
  if (block.kind === 'circuit') {
    const circuits = state.blocks.filter((b) => b.kind === 'circuit');
    return { kind: 'circuit', circuitNo: circuits.indexOf(block) + 1, circuitCount: circuits.length, round: state.current.task.round, rounds: block.rounds };
  }
  return { kind: block.kind, n: state.blocks.indexOf(block) + 1, m: state.blocks.length };
}

/** 0-100, counting done+skipped tasks over every task in the day (works the same for circuits and straight blocks). */
export function workoutProgress(state: WorkoutState): number {
  const total = state.blocks.reduce((a, b) => a + b.itemIds.length * b.rounds, 0);
  const done = state.blocks.reduce((a, b) => a + b.done.length + b.skipped.length, 0);
  return total ? Math.round((done / total) * 100) : 0;
}
