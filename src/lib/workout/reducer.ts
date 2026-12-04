import { buildBlocks } from './blocks';
import { HOLD_TRANSITION_S, TRANSITION_REST_S } from './constants';
import type { Block, RestKind, TaskRef, WorkoutDay, WorkoutEvent, WorkoutState } from './types';

const hasTask = (list: TaskRef[], ref: TaskRef) => list.some((t) => t.itemId === ref.itemId && t.round === ref.round);
const pushTask = (list: TaskRef[], ref: TaskRef) => (hasTask(list, ref) ? list : [...list, ref]);
const dropTask = (list: TaskRef[], ref: TaskRef) => list.filter((t) => !(t.itemId === ref.itemId && t.round === ref.round));

const getBlock = (blocks: Block[], blockId: string) => blocks.find((b) => b.id === blockId)!;
const withBlock = (blocks: Block[], blockId: string, fn: (b: Block) => Block) =>
  blocks.map((b) => (b.id === blockId ? fn(b) : b));

/** Move blockId to the end of the queue, but never past a trailing cool-down — cool-down always
 * stays last (WORKOUT_ENGINE §4: a deferred block goes to "the end of the queue", not past the day's close). */
function requeueAtEnd(blocks: Block[], queue: string[], blockId: string): string[] {
  const rest = queue.filter((id) => id !== blockId);
  const cooldownIdx = rest.findIndex((id) => getBlock(blocks, id).kind === 'cooldown');
  return cooldownIdx === -1 ? [...rest, blockId] : [...rest.slice(0, cooldownIdx), blockId, ...rest.slice(cooldownIdx)];
}

/** Next task for a straight block: its rounds in order, skipping any already done/skipped. */
function nextStraightTask(block: Block): TaskRef | null {
  const itemId = block.itemIds[0];
  for (let round = 0; round < block.rounds; round++) {
    const ref = { itemId, round };
    if (!hasTask(block.done, ref) && !hasTask(block.skipped, ref)) return ref;
  }
  return null;
}

/** Next task for a circuit: round by round, exercises in order except any deferred-for-this-round
 * exercise moves to the end (WORKOUT_ENGINE §4 "do it later"). */
function nextCircuitTask(block: Block): TaskRef | null {
  for (let round = 0; round < block.rounds; round++) {
    const remaining = block.itemIds.filter((id) => {
      const ref = { itemId: id, round };
      return !hasTask(block.done, ref) && !hasTask(block.skipped, ref);
    });
    if (!remaining.length) continue;
    const deferredIds = new Set(block.deferred.filter((d) => d.round === round).map((d) => d.itemId));
    const ordered = [...remaining.filter((id) => !deferredIds.has(id)), ...remaining.filter((id) => deferredIds.has(id))];
    return { itemId: ordered[0], round };
  }
  return null;
}

/** The task a block would resume at right now — used by the reducer's own advance logic, and by
 * the Busy "do something else" picker (selectors.ts) to preview a candidate block. */
export const nextTaskForBlock = (block: Block): TaskRef | null => (block.kind === 'circuit' ? nextCircuitTask(block) : nextStraightTask(block));

/** Enter the next task, resting first if `rest` is set (WORKOUT_ENGINE §2.3). */
function enterTaskOrRest(state: WorkoutState, now: number, rest: RestKind | null): WorkoutState {
  if (!rest) return { ...state, phase: 'task', restEndsAt: null, restKind: null, timerEndsAt: null, timerLeftMs: null, updatedAt: now };
  const ms = (rest === 'transition' ? TRANSITION_REST_S : rest === 'hold' || rest === 'switchSides' ? HOLD_TRANSITION_S : state.restS) * 1000;
  return { ...state, phase: 'rest', restEndsAt: now + ms, restKind: rest, timerEndsAt: null, timerLeftMs: null, updatedAt: now };
}

function finishQueue(state: WorkoutState, now: number): WorkoutState {
  const unfinished = state.blocks.some((b) => b.skipped.length > 0);
  return { ...state, current: null, phase: unfinished ? 'review' : 'done', restEndsAt: null, restKind: null, updatedAt: now };
}

/** Called after a task in `blockId` was just marked done/skipped: move to the next task in the
 * same block, the next block's first task, or finish. See WORKOUT_ENGINE §3.3. */
function afterResolve(state: WorkoutState, blocks: Block[], blockId: string, fromRound: number, now: number, opts: { noRest: boolean }): WorkoutState {
  const block = getBlock(blocks, blockId);
  const next = nextTaskForBlock(block);
  if (next) {
    const rest: RestKind | null = opts.noRest ? null
      : block.kind === 'hold' ? 'switchSides' // same pose's other side (ROADMAP M2.15 #3)
      : block.kind === 'circuit' && next.round === fromRound ? 'transition' : 'set';
    return enterTaskOrRest({ ...state, blocks, current: { blockId, task: next } }, now, rest);
  }
  const queue = state.queue.filter((id) => id !== blockId);
  const nextBlockId = queue[0];
  if (nextBlockId) {
    const nextBlock = getBlock(blocks, nextBlockId);
    const nextTask = nextTaskForBlock(nextBlock)!;
    const rest: RestKind | null = opts.noRest || block.kind === 'warmup' || block.kind === 'cooldown' ? null
      : block.kind === 'hold' ? 'hold' // preview of the next pose (ROADMAP M2.15 #3)
      : 'set';
    return enterTaskOrRest({ ...state, blocks, queue, current: { blockId: nextBlockId, task: nextTask } }, now, rest);
  }
  return finishQueue({ ...state, blocks, queue }, now);
}

/** Mark the whole exercise's remaining rounds skipped (SKIP_EXERCISE / PAIN). */
function skipWholeExercise(state: WorkoutState, now: number): WorkoutState {
  const { blockId, task } = state.current!;
  const blocks = withBlock(state.blocks, blockId, (b) => {
    const rounds = b.kind === 'circuit'
      ? Array.from({ length: b.rounds }, (_, r) => r)
      : Array.from({ length: b.rounds - task.round }, (_, k) => task.round + k);
    const skipped = rounds.reduce((acc, r) => pushTask(acc, { itemId: task.itemId, round: r }), b.skipped);
    return { ...b, skipped, deferred: b.deferred.filter((d) => d.itemId !== task.itemId) };
  });
  return afterResolve(state, blocks, blockId, task.round, now, { noRest: true });
}

export function startWorkout(day: WorkoutDay, sessionId: string, now: number): WorkoutState {
  const blocks = buildBlocks(day);
  const items = Object.fromEntries(day.items.map((it) => [it.id, it]));
  const first = blocks[0];
  const current = first ? { blockId: first.id, task: nextTaskForBlock(first)! } : null;
  return {
    sessionId, dayId: day.id, blocks, items, restS: day.rest,
    queue: blocks.map((b) => b.id),
    current,
    phase: current ? 'task' : 'done',
    restEndsAt: null, restKind: null, timerEndsAt: null, timerLeftMs: null,
    swaps: {}, lastLogId: null, lastLog: null, history: [], painItems: [],
    startedAt: now, updatedAt: now,
  };
}

export function workoutReducer(state: WorkoutState, event: WorkoutEvent): WorkoutState {
  switch (event.type) {
    case 'OPEN_LOG':
      return state.current ? { ...state, phase: 'logging', updatedAt: event.now } : state;
    case 'CLOSE_LOG':
      return { ...state, phase: 'task', updatedAt: event.now };

    case 'LOG':
    case 'TIMER_DONE': {
      if (!state.current) return state;
      const { blockId, task } = state.current;
      const blocks = withBlock(state.blocks, blockId, (b) => ({ ...b, done: pushTask(b.done, task) }));
      const resolved = afterResolve(state, blocks, blockId, task.round, event.now, { noRest: false });
      return { ...resolved, lastLogId: event.logId, lastLog: { blockId, task }, history: [...resolved.history, { blockId, task }] };
    }

    case 'TIMER_START': {
      if (!state.current) return state;
      const item = state.items[state.current.task.itemId];
      const ms = state.timerLeftMs ?? (item.seconds ?? 0) * 1000;
      return { ...state, timerEndsAt: event.now + ms, timerLeftMs: null, updatedAt: event.now };
    }
    case 'TIMER_PAUSE': {
      if (state.timerEndsAt == null) return state;
      return { ...state, timerLeftMs: Math.max(0, state.timerEndsAt - event.now), timerEndsAt: null, updatedAt: event.now };
    }

    case 'REST_ADD':
      return state.phase === 'rest' && state.restEndsAt != null
        ? { ...state, restEndsAt: state.restEndsAt + event.ms, updatedAt: event.now }
        : state;
    case 'REST_SKIP':
    case 'REST_DONE':
      return state.phase === 'rest'
        ? { ...state, phase: 'task', restEndsAt: null, restKind: null, updatedAt: event.now }
        : state;

    case 'BUSY': {
      if (!state.current) return state;
      const { blockId, task } = state.current;
      const block = getBlock(state.blocks, blockId);
      if (block.kind === 'warmup' || block.kind === 'cooldown' || block.kind === 'hold') return state; // never deferred

      if (block.kind === 'straight') {
        const blocks = withBlock(state.blocks, blockId, (b) => ({ ...b, deferredCount: b.deferredCount + 1 }));
        const queue = requeueAtEnd(state.blocks, state.queue, blockId);
        const nextBlockId = queue[0];
        const nextTask = nextTaskForBlock(getBlock(blocks, nextBlockId))!;
        return enterTaskOrRest({ ...state, blocks, queue, current: { blockId: nextBlockId, task: nextTask } }, event.now, null);
      }

      const others = block.itemIds.filter((id) => {
        const ref = { itemId: id, round: task.round };
        return id !== task.itemId && !hasTask(block.done, ref) && !hasTask(block.skipped, ref);
      });
      if (others.length > 0) {
        const blocks = withBlock(state.blocks, blockId, (b) => ({ ...b, deferred: [...b.deferred, task], deferredCount: b.deferredCount + 1 }));
        const nextTask = nextTaskForBlock(getBlock(blocks, blockId))!;
        return enterTaskOrRest({ ...state, blocks, current: { blockId, task: nextTask } }, event.now, null);
      }
      // already last in the round: skip it for this round, remembered via deferredCount for the review copy
      const blocks = withBlock(state.blocks, blockId, (b) => ({ ...b, skipped: pushTask(b.skipped, task), deferredCount: b.deferredCount + 1 }));
      return afterResolve(state, blocks, blockId, task.round, event.now, { noRest: true });
    }

    case 'PICK': {
      const block = state.blocks.find((b) => b.id === event.blockId);
      const task = block && nextTaskForBlock(block);
      return task ? enterTaskOrRest({ ...state, current: { blockId: block!.id, task } }, event.now, null) : state;
    }

    case 'SKIP_TASK': {
      if (!state.current) return state;
      const { blockId, task } = state.current;
      const blocks = withBlock(state.blocks, blockId, (b) => ({ ...b, skipped: pushTask(b.skipped, task) }));
      return afterResolve(state, blocks, blockId, task.round, event.now, { noRest: true });
    }
    case 'SKIP_EXERCISE':
      return state.current ? skipWholeExercise(state, event.now) : state;
    case 'PAIN': {
      if (!state.current) return state;
      const { itemId } = state.current.task;
      const resolved = skipWholeExercise(state, event.now);
      return { ...resolved, painItems: resolved.painItems.includes(itemId) ? resolved.painItems : [...resolved.painItems, itemId] };
    }

    case 'SWAP':
      return state.current
        ? { ...state, swaps: { ...state.swaps, [state.current.task.itemId]: event.exerciseId }, updatedAt: event.now }
        : state;

    case 'UNDO': {
      // Once the workout is done, the session is already closed and the activeWorkout row deleted —
      // reopening into 'task' here would recreate it out from under the DB's 'done' session.
      if (state.phase === 'done' || !state.lastLog) return state;
      const { blockId, task } = state.lastLog;
      const blocks = withBlock(state.blocks, blockId, (b) => ({ ...b, done: dropTask(b.done, task), skipped: dropTask(b.skipped, task) }));
      const queue = state.queue.includes(blockId) ? state.queue : [blockId, ...state.queue];
      return {
        ...state, blocks, queue, current: { blockId, task }, phase: 'task',
        restEndsAt: null, restKind: null, timerEndsAt: null, timerLeftMs: null,
        lastLogId: null, lastLog: null, history: state.history.slice(0, -1), updatedAt: event.now,
      };
    }

    case 'DELETE_LOG': {
      const { blockId, task } = event;
      const blocks = withBlock(state.blocks, blockId, (b) => ({ ...b, done: dropTask(b.done, task), skipped: dropTask(b.skipped, task) }));
      const queue = state.queue.includes(blockId) ? state.queue : [...state.queue, blockId];
      return { ...state, blocks, queue, updatedAt: event.now };
    }

    case 'GO_BACK': {
      const prev = state.history.at(-1);
      if (!prev) return state;
      return {
        ...state, current: prev, phase: 'task',
        restEndsAt: null, restKind: null, timerEndsAt: null, timerLeftMs: null,
        history: state.history.slice(0, -1), updatedAt: event.now,
      };
    }

    case 'FINISH_REQUEST': {
      const unfinished = state.queue.length > 0 || state.blocks.some((b) => b.skipped.length > 0);
      return { ...state, phase: unfinished ? 'review' : 'done', updatedAt: event.now };
    }
    case 'FINISH_CONFIRM':
      return { ...state, phase: 'done', updatedAt: event.now };

    default:
      return state;
  }
}
