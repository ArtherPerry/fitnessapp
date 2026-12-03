import { db, save } from '../db';
import type { ActiveWorkout } from '../db';
import type { WorkoutState } from './types';

const FRESH_MS = 4 * 60 * 60 * 1000;
const EXPIRE_MS = 24 * 60 * 60 * 1000;

export type ResumeAge = 'fresh' | 'stale' | 'expired';

/** WORKOUT_ENGINE §6: < 4h shows Resume, 4-24h shows the "didn't finish" banner, > 24h auto-closes. */
export function resumeAge(updatedAt: number, now: number): ResumeAge {
  const ms = now - updatedAt;
  if (ms < FRESH_MS) return 'fresh';
  if (ms < EXPIRE_MS) return 'stale';
  return 'expired';
}

export const anyLogged = (state: WorkoutState): boolean => state.blocks.some((b) => b.done.length > 0);

/** 'partial' if anything was logged, 'abandoned' otherwise — the outcome for any workout that
 * closes before finishing normally: leaving early, ending from Today, or the >24h sweep. Never
 * 'done' — that status is reserved for actually finishing (the review "Finish" or the last task
 * completing on its own), so a partial session doesn't silently advance the program or count
 * toward badges/streaks (ROADMAP M2.12 #1). */
export const closeOutcome = (state: WorkoutState): 'partial' | 'abandoned' => (anyLogged(state) ? 'partial' : 'abandoned');

/** The row to persist for this state, or null once the workout is done — there's nothing left to
 * resume, so persistence must stop here rather than writing it and racing the done-effect's delete. */
export const activeWorkoutRow = (state: WorkoutState): ActiveWorkout | null =>
  state.phase === 'done' ? null : { ...state, id: 'current' };

export const isFinishedRow = (row: ActiveWorkout): boolean => row.phase === 'done';

export const getActiveWorkout = (): Promise<ActiveWorkout | undefined> => db.activeWorkout.get('current');

/** Close the row's session and, for any outcome except 'partial', remove the local row — a
 * 'partial' close keeps it so "Finish the rest" (Today) can resume the exact paused state later,
 * unless `keepForResume: false` (the >24h sweep: too stale to offer resuming). */
export async function closeActiveWorkout(row: ActiveWorkout, outcome: 'done' | 'partial' | 'abandoned', opts: { keepForResume?: boolean } = {}) {
  const session = await db.sessions.get(row.sessionId);
  if (session && session.status === 'active') await save('sessions', { ...session, status: outcome, endedAt: Date.now() });
  if (outcome === 'partial' && opts.keepForResume !== false) return;
  await db.activeWorkout.delete('current');
}

/** Run once at app start: a workout left active over 24h closes itself (WORKOUT_ENGINE §6) — too
 * stale to keep offering as resumable, even if something was logged. */
export async function sweepExpiredActiveWorkout(now = Date.now()) {
  const row = await getActiveWorkout();
  if (row && resumeAge(row.updatedAt, now) === 'expired') {
    await closeActiveWorkout(row, closeOutcome(row), { keepForResume: false });
  }
}
