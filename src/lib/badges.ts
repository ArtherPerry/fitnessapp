import { todayKey } from './db';
import type { Key } from './i18n';
import type { Checkin, Session, SetLog } from './types';

export type BadgeId = 'firstWorkout' | 'firstFullWeek' | 'tenWorkouts' | 'firstWeightIncrease' | 'firstMeasurements';
export const BADGE_IDS: BadgeId[] = ['firstWorkout', 'firstFullWeek', 'tenWorkouts', 'firstWeightIncrease', 'firstMeasurements'];

/** No emoji in UI (CLAUDE.md) — each badge gets a small drawn icon from the shared `<Icon>` set. */
export const BADGE_ICON: Record<BadgeId, string> = {
  firstWorkout: 'check', firstFullWeek: 'calendar', tenWorkouts: 'flag', firstWeightIncrease: 'up', firstMeasurements: 'ruler',
};
export const BADGE_LABEL: Record<BadgeId, Key> = {
  firstWorkout: 'badgeFirstWorkout', firstFullWeek: 'badgeFirstFullWeek', tenWorkouts: 'badgeTenWorkouts',
  firstWeightIncrease: 'badgeFirstWeightIncrease', firstMeasurements: 'badgeFirstMeasurements',
};

const mondayOf = (d: Date) => {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
};
const weekKey = (d: Date) => todayKey(mondayOf(d));

/** Consecutive weeks (Mon–Sun), counting back from `now`, with 3+ *done* workouts each
 * (ROADMAP M2.4). The current, still-in-progress week doesn't break the streak if it hasn't
 * reached 3 yet — it just doesn't count until it does; any earlier week under 3 breaks it. */
export function weeklyStreak(sessions: Session[], now: Date = new Date()): number {
  const counts = new Map<string, number>();
  for (const s of sessions) {
    if (s.status !== 'done') continue;
    const k = weekKey(new Date(s.startedAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const currentWeek = weekKey(now);
  let streak = 0;
  const cursor = new Date(now);
  for (;;) {
    const k = weekKey(cursor);
    const count = counts.get(k) ?? 0;
    if (count >= 3) streak++;
    else if (k !== currentWeek) break;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

/** True once any exercise's best weight in a later *done* session beats its best weight in an
 * earlier one — the first time the user lifted heavier than before (ROADMAP M2.4). */
function hasWeightIncrease(sessions: Session[], logs: SetLog[]): boolean {
  const done = sessions.filter((s) => s.status === 'done').sort((a, b) => a.startedAt - b.startedAt);
  const bestSoFar = new Map<string, number>();
  for (const s of done) {
    const bySession = new Map<string, number>();
    for (const l of logs) {
      if (l.sessionId !== s.id || l.setNo <= 0 || l.deletedAt || l.skipped || l.pain != null || l.weightKg == null) continue;
      bySession.set(l.exerciseId, Math.max(bySession.get(l.exerciseId) ?? 0, l.weightKg));
    }
    for (const [exerciseId, w] of bySession) {
      const prevBest = bestSoFar.get(exerciseId);
      if (prevBest != null && w > prevBest) return true;
      bestSoFar.set(exerciseId, Math.max(prevBest ?? 0, w));
    }
  }
  return false;
}

/** Which badges have been earned so far, given everything logged to date (ROADMAP M2.4). */
export function earnedBadges({ sessions, logs, checkins }: { sessions: Session[]; logs: SetLog[]; checkins: Checkin[] }): BadgeId[] {
  const done = sessions.filter((s) => s.status === 'done');
  const out: BadgeId[] = [];
  if (done.length >= 1) out.push('firstWorkout');
  if (hasFullWeek(done)) out.push('firstFullWeek');
  if (done.length >= 10) out.push('tenWorkouts');
  if (hasWeightIncrease(sessions, logs)) out.push('firstWeightIncrease');
  if (checkins.length >= 1) out.push('firstMeasurements');
  return out;
}

function hasFullWeek(done: Session[]): boolean {
  const counts = new Map<string, number>();
  for (const s of done) {
    const k = weekKey(new Date(s.startedAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts.values()].some((c) => c >= 3);
}
