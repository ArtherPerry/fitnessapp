/** Structural input types — deliberately not the Dexie `Item`/`Day` (lib/types.ts), so this
 * module stays DB-free per WORKOUT_ENGINE §2. Schema v2 (M1.2) adds `group` to the real `Item`,
 * which then satisfies `WorkoutItem` structurally. */
export type WorkoutItem = {
  id: string;
  exerciseId: string;
  position: number;
  sets: number;
  reps: number[] | null;
  seconds: number | null;
  group: string | null;
};
/** `kind: 'hold'` (ROADMAP M2.15 #3, routines.ts) makes every item its own `'hold'` block, one pose
 * after another in order — no warm-up/circuit detection, unlike a gym day. */
export type WorkoutDay = { id: string; rest: number; items: WorkoutItem[]; kind?: 'hold' };

export type TaskRef = { itemId: string; round: number };
export type BlockKind = 'warmup' | 'straight' | 'circuit' | 'cooldown' | 'hold';

export type Block = {
  id: string; // stable: group id or item id
  kind: BlockKind;
  itemIds: string[]; // 1 for straight, 2-4 for circuit, in order
  rounds: number; // straight: sets; circuit: shared sets
  done: TaskRef[]; // completed tasks
  skipped: TaskRef[]; // tasks skipped today (includes "deferred, then skipped for this round")
  /** tasks pushed to the end of their round by BUSY → "do it later"; cleared once resolved. Not
   * in the WORKOUT_ENGINE §2.2 table — needed to implement the within-round reorder in §4. */
  deferred: TaskRef[];
  deferredCount: number; // how many times moved back (for UI copy)
};

export type Phase = 'task' | 'logging' | 'rest' | 'pick' | 'review' | 'done';
/** 'hold' = the 8 s preview before the next pose; 'switchSides' = the same 8 s, between a
 * unilateral pose's Left and Right halves (ROADMAP M2.15 #3). */
export type RestKind = 'set' | 'transition' | 'hold' | 'switchSides';

export type WorkoutState = {
  sessionId: string;
  dayId: string;
  blocks: Block[]; // all blocks, original order
  queue: string[]; // block ids not finished, current suggestion first
  current: { blockId: string; task: TaskRef } | null;
  phase: Phase;
  restEndsAt: number | null; // epoch ms
  restKind: RestKind | null;
  timerEndsAt: number | null; // timed task running
  timerLeftMs: number | null; // timed task paused
  swaps: Record<string, string>; // itemId -> exerciseId used instead today
  lastLogId: string | null; // for undo
  /** the task that produced lastLogId, so UNDO knows what to restore. Not in the §3.1 table — a
   * plain id can't locate a task on its own since logs aren't stored in this module. */
  lastLog: { blockId: string; task: TaskRef } | null;
  /** resolved tasks in order, for GO_BACK. Not in the §3.1 table, same reason as `lastLog`. */
  history: { blockId: string; task: TaskRef }[];
  /** itemIds stopped by PAIN — distinct from a plain skip so the review screen can list them
   * separately ("Stopped (pain) - ask a trainer") instead of offering "Do now". Not in the §3.1
   * table, same reason as `lastLog`/`history`. */
  painItems: string[];
  /** day.rest in seconds, carried so the reducer never needs the Day row again. */
  restS: number;
  /** items used by this workout, keyed by id — gives the reducer access to `seconds`/`reps`
   * without touching the DB. */
  items: Record<string, WorkoutItem>;
  startedAt: number;
  updatedAt: number;
};

/** Every event carries `now`; the reducer never reads the clock itself (pure, deterministic). */
export type WorkoutEvent =
  | { type: 'OPEN_LOG'; now: number }
  | { type: 'CLOSE_LOG'; now: number }
  | { type: 'LOG'; logId: string; now: number }
  | { type: 'TIMER_START'; now: number }
  | { type: 'TIMER_PAUSE'; now: number }
  | { type: 'TIMER_DONE'; logId: string; now: number }
  | { type: 'REST_ADD'; ms: number; now: number }
  | { type: 'REST_SKIP'; now: number }
  | { type: 'REST_DONE'; now: number }
  | { type: 'BUSY'; now: number }
  | { type: 'PICK'; blockId: string; now: number }
  | { type: 'SKIP_TASK'; now: number }
  | { type: 'SKIP_EXERCISE'; now: number }
  | { type: 'SWAP'; exerciseId: string; now: number }
  | { type: 'UNDO'; now: number }
  // EDIT_LOG isn't here: per WORKOUT_ENGINE §3.2 it "does not change the queue" — it's a plain
  // setLogs write the hook makes directly, with nothing for this reducer to do.
  | { type: 'DELETE_LOG'; blockId: string; task: TaskRef; now: number }
  | { type: 'GO_BACK'; now: number }
  | { type: 'FINISH_REQUEST'; now: number }
  | { type: 'FINISH_CONFIRM'; now: number }
  | { type: 'PAIN'; now: number };
