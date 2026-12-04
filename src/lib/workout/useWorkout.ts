import { useEffect, useRef, useState } from 'react';
import { alive, db, remove, save, uid } from '../db';
import type { ActiveWorkout } from '../db';
import { keepAwake, signal, tick } from '../device';
import { findLiveLog } from '../coach';
import { routineForDayId } from '../routines';
import type { Day, Item, Rating, Session, SetLog } from '../types';
import { startWorkout, workoutReducer } from './reducer';
import { activeWorkoutRow, closeActiveWorkout, closeOutcome, getActiveWorkout } from './resume';
import type { TaskRef, WorkoutState } from './types';

export type History = { logs: SetLog[]; sessions: Session[] };
type LogInput = { reps: number | null; seconds: number | null; weightKg: number | null; rating: Rating | null };

/** Effects layer for the engine (SYSTEM_DESIGN §1): owns the session, the clock, the wake lock,
 * and every setLogs write. The reducer itself stays pure — see WORKOUT_ENGINE §3. */
export function useWorkout(day: (Day & { items: Item[] }) | undefined, sound: boolean) {
  const [state, setState] = useState<WorkoutState | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [logs, setLogs] = useState<SetLog[]>([]);
  const [history, setHistory] = useState<History>({ logs: [], sessions: [] });
  const [now, setNow] = useState(() => Date.now());
  const [conflict, setConflict] = useState<ActiveWorkout | null>(null);
  // Keyed by day id, not a plain boolean: Player stays mounted across /workout/:dayId route changes
  // (same route, different param), so a one-shot flag would permanently block starting a new day
  // after the first. Still blocks React StrictMode's dev-only double effect run for the same day.
  const started = useRef<string | null>(null);
  const persistTimer = useRef<ReturnType<typeof setTimeout>>();
  const tickedForEndsAt = useRef<number | null>(null);
  const tickedSecond = useRef<number | null>(null);
  const [highlight, setHighlight] = useState(false);

  const startFresh = async (d: Day & { items: Item[] }, historyRows: History) => {
    const routine = routineForDayId(d.id);
    const sess = await save('sessions', {
      id: uid(), dayId: d.id, startedAt: Date.now(), endedAt: null, status: 'active',
      kind: routine ? 'routine' : 'program', routineId: routine?.id ?? null,
    } as Session);
    setSession(sess);
    setHistory(historyRows);
    setState(startWorkout(d, sess.id, Date.now()));
  };

  /** Debounced by the effect below; LOG/TIMER_DONE call this directly to flush right away. Never
   * writes a 'done' row — the done-effect below deletes it, and a late write must not resurrect it. */
  const persistNow = (next: WorkoutState) => {
    clearTimeout(persistTimer.current);
    const row = activeWorkoutRow(next);
    void (row ? db.activeWorkout.put(row) : db.activeWorkout.delete('current'));
  };

  // Start once per day, guarded against React StrictMode's dev-only double effect run. Resumes an
  // existing activeWorkout row for this day instead of creating a new session (WORKOUT_ENGINE §6) —
  // this is the real cross-reload idempotency; the ref above only guards the dev double-effect.
  useEffect(() => {
    if (!day || started.current === day.id) return;
    started.current = day.id;
    setState(null);
    setSession(null);
    setLogs([]);
    setConflict(null);
    void (async () => {
      const historyRows = { logs: alive(await db.setLogs.toArray()), sessions: alive(await db.sessions.toArray()) };
      const existing = await getActiveWorkout();

      if (existing && existing.dayId === day.id) {
        const sess = await db.sessions.get(existing.sessionId);
        // 'partial' (left early, not via a real finish) is just as resumable as 'active' — picking
        // it back up here makes it active again (ROADMAP M2.12 #1's "Finish the rest").
        if (sess && (sess.status === 'active' || sess.status === 'partial')) {
          const resumedSess = sess.status === 'partial' ? await save('sessions', { ...sess, status: 'active' as const }) : sess;
          setSession(resumedSess);
          setHistory(historyRows);
          setLogs(historyRows.logs.filter((l) => l.sessionId === sess.id));
          const restored: WorkoutState = existing;
          const n = Date.now();
          // Rest survives as an absolute restEndsAt; if it already passed while closed, catch up
          // silently (no beep) and let the clock take it from there.
          setState(restored.phase === 'rest' && restored.restEndsAt != null && restored.restEndsAt <= n
            ? workoutReducer(restored, { type: 'REST_DONE', now: n })
            : restored);
          return;
        }
      }
      // A leftover row for a DIFFERENT day's session that's no longer active (e.g. the owning tab
      // crashed) is safe to just close — there's no live session to lose.
      const otherSession = existing && await db.sessions.get(existing.sessionId);
      if (existing && (!otherSession || otherSession.status !== 'active')) {
        await closeActiveWorkout(existing, closeOutcome(existing));
        await startFresh(day, historyRows);
        return;
      }
      if (existing) {
        // A different day's workout is genuinely still active — ask before silently closing it.
        setHistory(historyRows);
        setConflict(existing);
        return;
      }

      await startFresh(day, historyRows);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  // Persist on every state change, debounced 300 ms (WORKOUT_ENGINE §6). Never for 'done' — the
  // done-effect below deletes the row immediately, and a debounced write landing after it would
  // otherwise resurrect it.
  useEffect(() => {
    if (!state || state.phase === 'done') return;
    persistTimer.current = setTimeout(() => persistNow(state), 300);
    return () => clearTimeout(persistTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const dispatch = (event: Parameters<typeof workoutReducer>[1]) => setState((s) => (s ? workoutReducer(s, event) : s));

  const doLog = async (input: LogInput, atMs: number) => {
    if (!state?.current || !session) return;
    const { blockId, task } = state.current;
    const it = state.items[task.itemId];
    const exerciseId = state.swaps[it.id] ?? it.exerciseId;
    // GO_BACK leaves the earlier log in place and makes the task current again — logging it a
    // second time must update that same row, not insert a duplicate for this (session, item, round).
    const existing = findLiveLog(logs, it.id, task.round);
    const logId = existing?.id ?? uid();
    const row = await save('setLogs', {
      id: logId, sessionId: session.id, exerciseId, setNo: task.round + 1,
      reps: input.reps, seconds: input.seconds, weightKg: input.weightKg, rating: input.rating,
      swappedFrom: state.swaps[it.id] ? it.exerciseId : null, pain: null, at: atMs,
      itemId: it.id, round: task.round, blockId, skipped: false,
    } as SetLog);
    setLogs((l) => (existing ? l.map((x) => (x.id === logId ? row : x)) : [...l, row]));
    const event = input.seconds != null ? { type: 'TIMER_DONE' as const, logId, now: atMs } : { type: 'LOG' as const, logId, now: atMs };
    const next = workoutReducer(state, event);
    setState(next);
    persistNow(next); // a logged set is never at risk of the 300 ms debounce window
  };

  // Clock: compares now to restEndsAt/timerEndsAt every 250 ms. Never a decrementing counter (WORKOUT_ENGINE §7).
  useEffect(() => {
    if (!state) return;
    const h = window.setInterval(() => {
      const n = Date.now();
      setNow(n);

      // Last 3 seconds of a running rest or timed set: one short tick per whole second.
      const endsAt = state.phase === 'rest' ? state.restEndsAt : state.timerEndsAt;
      if (endsAt != null) {
        if (tickedForEndsAt.current !== endsAt) { tickedForEndsAt.current = endsAt; tickedSecond.current = null; }
        const secondsLeft = Math.ceil((endsAt - n) / 1000);
        if (secondsLeft > 0 && secondsLeft <= 3 && secondsLeft !== tickedSecond.current) {
          tickedSecond.current = secondsLeft;
          tick(sound);
        }
      }

      if (state.phase === 'rest' && state.restEndsAt != null && n >= state.restEndsAt) {
        // Rest that ended while the page was hidden/throttled lands here very overdue — sounding a
        // tone for a moment that already passed is jarring, so show a brief highlight instead (WORKOUT_ENGINE §7).
        if (n - state.restEndsAt > 1000) setHighlight(true); else signal(sound);
        dispatch({ type: 'REST_DONE', now: n });
      } else if (state.timerEndsAt != null && n >= state.timerEndsAt) {
        if (n - state.timerEndsAt > 1000) setHighlight(true); else signal(sound);
        const it = state.items[state.current!.task.itemId];
        void doLog({ reps: null, seconds: it.seconds, weightKg: null, rating: null }, n);
      }
    }, 250);
    return () => clearInterval(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, sound]);

  // The highlight is brief — clear it shortly after.
  useEffect(() => {
    if (!highlight) return;
    const h = window.setTimeout(() => setHighlight(false), 1500);
    return () => clearTimeout(h);
  }, [highlight]);

  // Close the session once the workout is done, and drop the local resume row — nothing left to resume.
  useEffect(() => {
    if (state?.phase !== 'done' || !session || session.status === 'done') return;
    clearTimeout(persistTimer.current); // belt and suspenders: no stale debounced write can land after this
    void save('sessions', { ...session, status: 'done' as const, endedAt: Date.now() }).then(setSession);
    void db.activeWorkout.delete('current');
  }, [state?.phase, session]);

  const active = Boolean(state) && state?.phase !== 'done';
  useEffect(() => {
    if (!active) return;
    void keepAwake(true);
    return () => { void keepAwake(false); };
  }, [active]);

  const left = (() => {
    if (!state) return 0;
    if (state.phase === 'rest' && state.restEndsAt != null) return Math.max(0, state.restEndsAt - now);
    if (state.timerEndsAt != null) return Math.max(0, state.timerEndsAt - now);
    if (state.timerLeftMs != null) return state.timerLeftMs;
    const it = state.current && state.items[state.current.task.itemId];
    return it?.seconds ? it.seconds * 1000 : 0;
  })();

  return {
    state, session, logs, history, left, conflict, highlight,
    /** The conflict confirm's "end it and start this one" — closes the other day's workout, then starts this one. */
    endOtherAndStart: async () => {
      if (!day || !conflict) return;
      await closeActiveWorkout(conflict, closeOutcome(conflict));
      setConflict(null);
      await startFresh(day, history);
    },
    openLog: () => dispatch({ type: 'OPEN_LOG', now: Date.now() }),
    closeLog: () => dispatch({ type: 'CLOSE_LOG', now: Date.now() }),
    log: (input: LogInput) => doLog(input, Date.now()),
    busy: () => dispatch({ type: 'BUSY', now: Date.now() }),
    pick: (blockId: string) => dispatch({ type: 'PICK', blockId, now: Date.now() }),
    /** "Skip for today" — the Busy sheet's fallback once there's nowhere else to go. */
    skipExercise: () => dispatch({ type: 'SKIP_EXERCISE', now: Date.now() }),
    /** Un-skip these rounds (a no-op for any that were never skipped) and make the block current —
     * "Do now" on a review row. */
    retry: (blockId: string, rounds: TaskRef[]) => {
      for (const task of rounds) dispatch({ type: 'DELETE_LOG', blockId, task, now: Date.now() });
      dispatch({ type: 'PICK', blockId, now: Date.now() });
    },
    /** "Do the rest": requeue every unfinished round, then resume at the first one. */
    doTheRest: (rows: { blockId: string; rounds: TaskRef[] }[]) => {
      for (const row of rows) for (const task of row.rounds) dispatch({ type: 'DELETE_LOG', blockId: row.blockId, task, now: Date.now() });
      if (rows[0]) dispatch({ type: 'PICK', blockId: rows[0].blockId, now: Date.now() });
    },
    pain: async (place: string) => {
      if (!state?.current || !session) return;
      const { blockId, task } = state.current;
      const it = state.items[task.itemId];
      const row = await save('setLogs', {
        id: uid(), sessionId: session.id, exerciseId: state.swaps[it.id] ?? it.exerciseId, setNo: 0,
        reps: null, seconds: null, weightKg: null, rating: null, swappedFrom: state.swaps[it.id] ? it.exerciseId : null,
        pain: place, at: Date.now(), itemId: it.id, round: task.round, blockId, skipped: true,
      } as SetLog);
      setLogs((l) => [...l, row]);
      dispatch({ type: 'PAIN', now: Date.now() });
    },
    swap: (exerciseId: string) => dispatch({ type: 'SWAP', exerciseId, now: Date.now() }),
    /** Soft-deletes the just-made log and restores the task as current — the 10 s Undo toast. */
    undo: async () => {
      if (!state?.lastLogId) return;
      const logId = state.lastLogId;
      await remove('setLogs', logId);
      setLogs((l) => l.filter((x) => x.id !== logId));
      dispatch({ type: 'UNDO', now: Date.now() });
    },
    /** A reps/weight/rating correction from the "This workout" sheet — doesn't touch the queue. */
    editLog: async (log: SetLog, patch: Partial<Pick<SetLog, 'reps' | 'weightKg' | 'rating'>>) => {
      const row = await save('setLogs', { ...log, ...patch });
      setLogs((l) => l.map((x) => (x.id === log.id ? row : x)));
    },
    /** Deletes a specific log from the "This workout" sheet, un-marking its task and requeuing the block. */
    deleteLog: async (log: SetLog) => {
      await remove('setLogs', log.id);
      setLogs((l) => l.filter((x) => x.id !== log.id));
      if (log.itemId && log.blockId && log.round != null) {
        dispatch({ type: 'DELETE_LOG', blockId: log.blockId, task: { itemId: log.itemId, round: log.round }, now: Date.now() });
      }
    },
    goBack: () => dispatch({ type: 'GO_BACK', now: Date.now() }),
    timerStart: () => dispatch({ type: 'TIMER_START', now: Date.now() }),
    timerPause: () => dispatch({ type: 'TIMER_PAUSE', now: Date.now() }),
    restSkip: () => dispatch({ type: 'REST_SKIP', now: Date.now() }),
    restAdd: (ms: number) => dispatch({ type: 'REST_ADD', ms, now: Date.now() }),
    finishRequest: () => dispatch({ type: 'FINISH_REQUEST', now: Date.now() }),
    finishConfirm: () => dispatch({ type: 'FINISH_CONFIRM', now: Date.now() }),
    leave: async () => {
      const row = state ? activeWorkoutRow(state) : null;
      if (row) await closeActiveWorkout(row, closeOutcome(state!));
      else await db.activeWorkout.delete('current');
    },
  };
}
