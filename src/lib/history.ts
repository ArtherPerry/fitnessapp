import { todayKey } from './db';
import { WARMUP_IDS } from './workout/constants';
import type { Rating, Session, SetLog } from './types';

export type HistorySet = { reps: number | null; weightKg: number | null; rating: Rating | null };
export type HistorySession = { sessionId: string; date: string; sets: HistorySet[] };

/** The last `n` *done* sessions in which this exercise was actually performed, newest first —
 * same skipped/pain/soft-delete exclusions as `historyFor` in coach.ts (ROADMAP M2.5). */
export function sessionsFor(exerciseId: string, logs: SetLog[], sessions: Session[], n: number): HistorySession[] {
  const done = new Map(sessions.filter((s) => s.status === 'done').map((s) => [s.id, s]));
  const bySession = new Map<string, SetLog[]>();
  for (const l of logs) {
    if (l.exerciseId !== exerciseId || l.deletedAt || l.skipped || l.pain != null || !done.has(l.sessionId)) continue;
    bySession.set(l.sessionId, [...(bySession.get(l.sessionId) ?? []), l]);
  }
  return [...bySession.entries()]
    .sort(([a], [b]) => done.get(b)!.startedAt - done.get(a)!.startedAt)
    .slice(0, n)
    .map(([sessionId, setLogs]) => ({
      sessionId,
      date: todayKey(new Date(done.get(sessionId)!.startedAt)),
      sets: [...setLogs].sort((a, b) => a.setNo - b.setNo).map((l) => ({ reps: l.reps, weightKg: l.weightKg, rating: l.rating })),
    }));
}

/** The heaviest set — ties broken by most reps. Null if none of the sets has a weight. */
export function bestSet(sets: HistorySet[]): HistorySet | null {
  return sets.reduce<HistorySet | null>((best, s) => {
    if (s.weightKg == null) return best;
    if (!best || best.weightKg == null) return s;
    if (s.weightKg > best.weightKg) return s;
    if (s.weightKg === best.weightKg && (s.reps ?? 0) > (best.reps ?? 0)) return s;
    return best;
  }, null);
}

export type Trend = 'up' | 'same' | 'down' | null;

/** The latest session's best weight vs. the session 3 sessions before it — `sessions` must be
 * newest-first, as `sessionsFor` returns. Null without at least 4 sessions to compare. */
export function trend(sessions: HistorySession[]): Trend {
  if (sessions.length < 4) return null;
  const latest = bestSet(sessions[0].sets);
  const past = bestSet(sessions[3].sets);
  if (!latest?.weightKg || !past?.weightKg) return null;
  if (latest.weightKg > past.weightKg) return 'up';
  if (latest.weightKg < past.weightKg) return 'down';
  return 'same';
}

export type SessionSummary = { exercisesDone: number; sets: number; minutes: number; volumeKg: number };

/** Stats for one finished session: distinct exercises, real sets, elapsed minutes, and total
 * volume (weight × reps summed across every real set) — same skipped/pain/soft-delete exclusions
 * as elsewhere (ROADMAP M2.2), plus warm-up/cool-down (ROADMAP M2.14 #5): those log a normal
 * setNo like any other exercise, so they need their own `WARMUP_IDS` check, not just `setNo > 0`
 * (which only excludes the pain-log convention). */
export function sessionSummary(session: Session, logs: SetLog[]): SessionSummary {
  const real = logs.filter((l) => l.sessionId === session.id && l.setNo > 0 && !l.deletedAt && !l.skipped && l.pain == null && !WARMUP_IDS.has(l.exerciseId));
  return {
    exercisesDone: new Set(real.map((l) => l.exerciseId)).size,
    sets: real.length,
    minutes: Math.max(1, Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 60000)),
    volumeKg: real.reduce((sum, l) => sum + (l.weightKg ?? 0) * (l.reps ?? 0), 0),
  };
}

/** "3 × 16 @ 6 kg" — equal reps collapse to one number (else joined with `/`, like `fmtItem`);
 * no weight suffix for a bodyweight exercise. */
export function fmtSessionSets(sets: HistorySet[]): string {
  const reps = sets.map((s) => s.reps ?? 0);
  const repsStr = reps.every((r) => r === reps[0]) ? String(reps[0]) : reps.join('/');
  const weights = [...new Set(sets.map((s) => s.weightKg).filter((w): w is number => w != null))];
  const weightStr = weights.length === 0 ? '' : weights.length === 1 ? ` @ ${weights[0]} kg` : ` @ ${Math.min(...weights)}–${Math.max(...weights)} kg`;
  return `${sets.length} × ${repsStr}${weightStr}`;
}
