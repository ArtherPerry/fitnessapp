# Workout engine spec

How a workout runs, from the tap on **Start** to the summary. This replaces the ad-hoc state in `src/screens/Player.tsx`. Status: **to build** (ROADMAP M1).

The real-gym rule that drives the design:

> When a machine or the dumbbells are taken, you don't wait. You do another exercise and come back to it.

So a workout is **not** a fixed list played in order. It is a set of exercises with a *suggested* order. The person can do whatever is free next, and the app keeps track of what is left.

---

## 1. Concepts

| Term | Meaning |
| --- | --- |
| **Plan item** | One row of a program day (`Item`): exercise, sets, reps per set or seconds. |
| **Block** | What gets done together. A *straight* block is one exercise done for all its sets. A *circuit* block is 2–4 exercises done one after another as a round, repeated for N rounds. |
| **Task** | One set of one exercise inside a block (e.g. "Dumbbell squat, set 2"). The unit the player shows on screen. |
| **Queue** | Ordered list of blocks still to do. The front block is the suggestion; the person may pick any other. |
| **Deferred** | A block (or exercise within a circuit round) moved back because its equipment was busy. |
| **Skipped** | A task the person chose not to do today. Logged as skipped, never as failure. |
| **Active workout** | The persisted state of an in-progress workout, so it survives the app being closed (§6). |

### Warm-up and cool-down
Items whose exercise is `dynamic-stretch`, `warm-up-walk` or `static-stretch` are **warm-up** (if at the start of the day) or **cool-down** (if at the end). They are always first/last, never deferred, and never followed by rest. Keep the set of IDs in one constant (`WARMUP_IDS` in `lib/workout/constants.ts`).

---

## 2. Building blocks from a day

Function: `buildBlocks(day: Day & { items: Item[] }): Block[]` (pure).

### 2.1 Circuits
The gym sheet's Circuit day numbers exercises 1-2-3, 1-2-3 …: each run of three is a mini-circuit done for 3 rounds.

Add to `Item` (schema v2, see SYSTEM_DESIGN §4): `group: string | null`. Items sharing a non-null `group` on the same day, in position order, form one circuit block. `null` = straight block.

Template change: Day 1 groups (position order):
- `c1`: bend-and-lift, dumbbell-swing, lunges
- `c2`: squat-press, wood-chop, hay-bailer
- `c3`: chest-press-machine, shoulder-press, lat-pulldown-close
- `c4`: low-row, triceps-pushdown, biceps-curl

Rounds = the items' `sets` (all items in a group must share `sets`; the Plan editor enforces it). Reps per round come from each item's `reps[round]` (20/16/12 on Day 1).

Day 3 (Cardio) stays straight blocks for now. **Open question for the trainer:** should the 30-second moves be a circuit too? If yes, set groups in the template; the engine needs no change.

### 2.2 Block shape
```ts
type Block = {
  id: string;                 // stable: group id or item id
  kind: 'warmup' | 'straight' | 'circuit' | 'cooldown';
  itemIds: string[];          // 1 for straight, 2–4 for circuit, in order
  rounds: number;             // straight: sets; circuit: shared sets
  // progress
  done: TaskRef[];            // completed tasks
  skipped: TaskRef[];         // tasks skipped today
  deferredCount: number;      // how many times moved back (for UI copy)
};
type TaskRef = { itemId: string; round: number };  // round = set index for straight blocks
```

### 2.3 Rest rules
| Moment | Rest |
| --- | --- |
| Between sets of a straight block | `day.rest` (60 s default) |
| Between exercises inside a circuit round | `TRANSITION` = 15 s (walk to the next station), skippable |
| After a full circuit round | `day.rest` |
| After a block ends, before the next block | `day.rest` |
| After warm-up/cool-down or a skip | none |
| After the last task | none → summary |

Constants live in `lib/workout/constants.ts`. Confirm 15 s with the trainer.

---

## 3. State machine

One reducer, `workoutReducer(state, event): WorkoutState`, pure and fully unit-tested. The Player screen renders from state and dispatches events. Side effects (DB writes, sounds, wake lock) happen in a thin hook `useWorkout()` that listens to state changes.

### 3.1 State
```ts
type Phase = 'task' | 'logging' | 'rest' | 'pick' | 'review' | 'done';
type WorkoutState = {
  sessionId: string;
  dayId: string;
  blocks: Block[];            // all blocks, original order
  queue: string[];            // block ids not finished, current suggestion first
  current: { blockId: string; task: TaskRef } | null;
  phase: Phase;
  restEndsAt: number | null;  // epoch ms
  restKind: 'set' | 'transition' | null;
  timerEndsAt: number | null; // timed task running
  timerLeftMs: number | null; // timed task paused
  swaps: Record<string, string>; // itemId -> exerciseId used instead today
  lastLogId: string | null;   // for undo
  startedAt: number;
  updatedAt: number;
};
```

### 3.2 Events
| Event | Effect |
| --- | --- |
| `START(day, now)` | Build blocks, queue = all, current = first task of first block, phase `task`. |
| `OPEN_LOG` / `CLOSE_LOG` | `task` ⇄ `logging` (reps-based tasks only). |
| `LOG(log)` | Mark current task done, store `lastLogId`, advance (§3.3). |
| `TIMER_START(now)` / `TIMER_PAUSE(now)` / `TIMER_DONE(now)` | Timed tasks. `TIMER_DONE` logs seconds and advances. |
| `REST_ADD(ms)` / `REST_SKIP` / `REST_DONE` | Rest control. `REST_DONE` fires from the clock when `now ≥ restEndsAt`. |
| `BUSY` | Equipment taken → §4.1. |
| `PICK(blockId)` | Person chose a different block from the "Do something else" sheet → becomes current. |
| `SKIP_TASK` | Skip this set only; advance. |
| `SKIP_EXERCISE` | Skip all remaining sets of this exercise today. |
| `SWAP(exerciseId)` | Replace the exercise for today (easier version or alternative); progress kept. |
| `UNDO` | Revert the last `LOG` (within 10 s toast, or from the review list). |
| `EDIT_LOG(logId, patch)` / `DELETE_LOG(logId)` | From the "This workout" list; does not change the queue unless the task becomes undone. |
| `GO_BACK` | Return to the previous task (re-do it; the earlier log stays until edited/deleted). |
| `FINISH_REQUEST` | Go to `review` if anything is unfinished, else `done`. |
| `FINISH_CONFIRM` | `done` (unfinished tasks are left as not done). |
| `PAIN(place)` | Log pain on the exercise, `SKIP_EXERCISE`, show the trainer note. |

### 3.3 Advance algorithm
After a task completes or is skipped:
1. **Straight block:** if sets remain → same exercise, next set, rest `set`.
2. **Circuit block:** next exercise in the round that is not done/skipped → transition rest. If the round is finished and rounds remain → round + 1, first exercise, rest `set`.
3. **Block finished** (every task done or skipped) → remove from `queue`. Next block = `queue[0]` → rest `set` (none if the finished block was warm-up). 
4. **Queue empty** → `FINISH_REQUEST` logic: deferred or skipped work → `review`; otherwise `done`.

Rest never starts after the final task.

---

## 4. Busy equipment and "do something else"

The main control on the task screen is the log button. Next to it, a secondary **"Busy?"** button (label: *Machine busy* / *စက်မအား*) opens a sheet with three choices, in this order:

1. **Do it later** (default, top). Moves this block to the **end of the queue** (`deferredCount++`). The next block in the queue becomes current. Progress inside the block is kept (if set 1 of 3 was done, coming back starts at set 2).
2. **Do something else now.** Shows the remaining blocks with thumbnail, name, equipment and sets left. Equipment-free or different-equipment blocks are listed first. Tapping one dispatches `PICK`; the busy block stays where it was in the queue.
3. **Use another exercise.** Alternatives for the same muscle group with different equipment (existing swap list). Dispatches `SWAP`.

Rules:
- Circuit block: *Do it later* moves **only this exercise** to the end of the current round (it is done after the others in the round). If it is already last in the round, it is skipped for this round and marked `deferred` so the review can offer it.
- A block deferred 2+ times shows a quiet line on its card in the picker: "Still busy? You can skip it today."
- Warm-up/cool-down cannot be deferred.
- Deferring never counts against the person: no red, no "missed".

### 4.1 Review before finishing
When the queue ends with skipped or deferred work, show `review`:
- Title: *Almost done* (not "incomplete").
- List: each unfinished exercise with what's left ("2 sets left").
- Each row: **Do now** (makes it current) or leave it.
- Primary: **Finish workout**. Secondary: **Do the rest**.

---

## 5. Logging, undo and edit
- `LOG` writes a `SetLog` immediately (`save('setLogs', …)`). The log carries `itemId`, `round` and `blockId` (schema v2) so edits map back to tasks.
- After each log, a toast for 10 s: *Set 2 saved · Undo*. `UNDO` soft-deletes that log (`remove`) and restores the task as current.
- A **"This workout"** sheet (open from the top bar) lists every log of the session grouped by exercise: reps × weight, rating. Tapping a row opens an edit sheet (reps, weight, rating, delete).
- Weight carry-over: the next set of the same exercise pre-fills the weight just used; first set uses the coach suggestion (`suggestWeight`).

---

## 6. Resume after the app closes
Persist the whole `WorkoutState` to a **local-only** Dexie table `activeWorkout` (single row, id `current`) on every state change (debounced 300 ms, plus immediately on `LOG`).

On app start:
| Active workout found | Behaviour |
| --- | --- |
| `updatedAt` < 4 h ago | Today shows a banner *Workout in progress · Day 4 · 5 of 9 done* with **Resume** (primary) and **End it**. Opening `/workout/:dayId` resumes automatically. |
| 4–24 h ago | Same banner, copy *You didn't finish yesterday's workout*. **Save what I did** closes the session as `done` with what was logged; **Discard** marks it `abandoned`. |
| > 24 h | Close it automatically as `done` if anything was logged, else `abandoned`; delete the row. |

Rest and timers survive because they are stored as absolute `restEndsAt` / `timerEndsAt`. On resume, if `restEndsAt` passed, go straight to the task (no beep).

Session creation must be idempotent: `START` only creates a session when there is no active workout. This also fixes the duplicate sessions created by React StrictMode in dev.

---

## 7. Timer and alerts
- Clock: one `setInterval(250 ms)` in `useWorkout`; it compares `Date.now()` with `restEndsAt`/`timerEndsAt` and dispatches `REST_DONE`/`TIMER_DONE`. No decrementing counters.
- Last 3 seconds of rest and timed sets: short tick each second; end: longer tone + vibration (Android). Respect `settings.sound`.
- Keep the screen on with the Wake Lock API for the whole workout; re-request it on `visibilitychange` (browsers release it when the page is hidden).
- When the page comes back to the foreground after rest ended in the background: show the task screen with a brief highlight; no sound.
- Lock-screen alerts are out of scope for v1 (they need Web Push from a server). Documented in SYSTEM_DESIGN §7.

---

## 8. Summary
After `done`:
- Close the session (`status: 'done'`, `endedAt`).
- Stats: exercises done, sets done, minutes, skipped count (neutral wording: "2 saved for next time").
- Records: best weight per exercise vs all earlier sessions (existing logic).
- Next-time suggestions from `suggestWeight` (up to 2).
- Streak/week progress line (ROADMAP M2).
- Delete the `activeWorkout` row.

---

## 9. Tests (minimum, `lib/workout/*.test.ts`)
1. `buildBlocks` groups Day 1 into 4 circuits of 3 and keeps warm-up first.
2. Straight block: 3 sets advance in place, then next block; rest kinds correct.
3. Circuit: A1→B1→C1 (transition rests) → round rest → A2…; reps follow `reps[round]`.
4. `BUSY → later` on a straight block moves it to the end; progress kept; returns at the right set.
5. `BUSY → later` in a circuit moves the exercise to the end of the round; if last, marks deferred.
6. `PICK` changes current without reordering others.
7. `SKIP_EXERCISE` marks remaining sets skipped; review shows it.
8. `UNDO` restores the task and removes the log.
9. Queue empty with deferred work → `review`; with none → `done`.
10. Persist/restore round-trip (`JSON.parse(JSON.stringify(state))` equals state) and resume rules by age.
11. Warm-up never deferred; no rest after warm-up or after the final task.
