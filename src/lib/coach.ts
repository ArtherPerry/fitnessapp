import type { Checkin, FoodMode, Item, Meal, Rating, Session, SetLog } from './types';

/** Targets/water/meals only show once the user has actually chosen a plan (ROADMAP M1.8) — never
 * for `null` (not asked yet) or `off` (declined). */
export const foodPlanActive = (mode: FoodMode): boolean => mode === 'gym' || mode === 'custom';

/** The gym's specific portion checklist (and its "Eat light after 7 pm"/Avoid notes) only make
 * sense for the gym's specific plan — a custom plan has no such assumptions (ROADMAP M1.9 #3). */
export const showPortionChecklist = (mode: FoodMode): boolean => mode === 'gym';

/** Default per-meal kcal/protein for a brand-new custom plan: a generic 30/40/10/20 time-of-day
 * split of the day's targets — not the gym's own meal numbers, which only fit its specific plan
 * (ROADMAP M1.9 #3). Keeps each meal's key and time; the user can edit kcal/protein from here. */
export const MEAL_SPLIT: Record<string, number> = { breakfast: 0.3, lunch: 0.4, snack: 0.1, dinner: 0.2 };
export function splitMeals(baseMeals: readonly Meal[], kcal: number, protein: number): Meal[] {
  return baseMeals.map((m) => ({
    ...m,
    kcal: Math.round(kcal * (MEAL_SPLIT[m.key] ?? 0)),
    protein: Math.round(protein * (MEAL_SPLIT[m.key] ?? 0)),
  }));
}

/** Which program day comes next: completed sessions cycle through the days; missed days shift, never double up. */
export function nextDayIndex(doneSessions: number, dayCount: number) {
  return dayCount ? doneSessions % dayCount : 0;
}

export function programWeek(doneSessions: number, daysPerWeek: number, weeks: number) {
  return Math.min(weeks, Math.floor(doneSessions / Math.max(1, daysPerWeek)) + 1);
}

export const targetFor = (item: Pick<Item, 'reps'>, setIndex: number) =>
  item.reps ? item.reps[Math.min(setIndex, item.reps.length - 1)] : null;

export type Suggestion =
  | { kind: 'first'; weightKg: null }
  | { kind: 'same' | 'up' | 'down'; weightKg: number | null; reason: string };

/** Dumbbells and kettlebells jump 2 kg (the next pair); other lower-body moves 5 kg; everything else 2.5 kg. */
const stepFor = (group: string, equipment?: string) =>
  equipment === 'dumbbell' || equipment === 'kettlebell' ? 2 : group === 'legs' ? 5 : 2.5;

/**
 * Double progression: when every set of the last session hit its target and none felt hard, add one step.
 * Two sessions in a row with a hard set: drop one step. Otherwise repeat. Never applied silently.
 */
export function suggestWeight(item: Pick<Item, 'reps' | 'sets'>, group: string, history: SetLog[][], equipment?: string): Suggestion {
  const [last, prev] = history;
  if (!last || !last.length) return { kind: 'first', weightKg: null };
  const weights = last.map((s) => s.weightKg).filter((w): w is number => w != null);
  const w = weights.length ? Math.max(...weights) : null;
  const hard = (logs: SetLog[]) => logs.some((s) => s.rating === 'hard');
  if (hard(last) && prev && hard(prev) && w != null) {
    return { kind: 'down', weightKg: Math.max(0, w - stepFor(group, equipment)), reason: 'Two sessions felt hard' };
  }
  const allHit = last.length >= item.sets && last.every((s, i) => (s.reps ?? 0) >= (targetFor(item, i) ?? 0));
  if (allHit && !hard(last) && w != null) {
    return { kind: 'up', weightKg: w + stepFor(group, equipment), reason: 'Every set hit its target' };
  }
  return { kind: 'same', weightKg: w, reason: 'Repeat until every set hits its target' };
}

/** Group set logs by session, newest session first, for one exercise. Skipped and pain rows are
 * not real sets — counting them would wrongly read as a missed target in `suggestWeight`. */
export function historyFor(exerciseId: string, logs: SetLog[], sessions: Session[]): SetLog[][] {
  const done = new Map(sessions.filter((s) => s.status === 'done').map((s) => [s.id, s.startedAt]));
  const by = new Map<string, SetLog[]>();
  for (const l of logs) {
    if (l.exerciseId !== exerciseId || l.deletedAt || !done.has(l.sessionId) || l.skipped || l.pain != null) continue;
    by.set(l.sessionId, [...(by.get(l.sessionId) ?? []), l]);
  }
  return [...by.entries()]
    .sort((a, b) => (done.get(b[0]) ?? 0) - (done.get(a[0]) ?? 0))
    .map(([, v]) => v.sort((a, b) => a.setNo - b.setNo));
}

export const ratingLabel: Record<Rating, string> = { easy: '4 or more', right: '2 or 3', hard: '0 or 1' };

/** The log sheet's manual +/- step for today's actual weight: 2 kg for dumbbells/kettlebells (the
 * next pair), 1 kg otherwise (ROADMAP M1.7). Distinct from `stepFor`'s next-session suggestion step. */
export const manualWeightStep = (equipment: string): 1 | 2 => (equipment === 'dumbbell' || equipment === 'kettlebell' ? 2 : 1);

/** First time ever logging this exercise's weight (no suggestion to go on) — the log sheet
 * requires a real weight before the rating buttons enable, instead of silently letting a
 * beginner's first set go unweighted (ROADMAP M1.8 #5). */
export const firstWeightedSet = (usesWeight: boolean, suggestionKind: Suggestion['kind'] | undefined): boolean =>
  usesWeight && suggestionKind === 'first';

/** Whether this exercise has ever had a real weight logged — this session or a past one.
 * `suggestWeight`'s 'first' kind only looks at *completed* past sessions, so it still reads
 * "first" for round 2+ of an exercise within the still-active session it was just weighed in;
 * this is what actually gates the "First time: start light…" hint (ROADMAP M1.10 #3). */
export const hasWeightedLog = (exerciseId: string, logs: SetLog[]): boolean =>
  logs.some((l) => l.exerciseId === exerciseId && l.weightKg != null && !l.deletedAt);

export const ratingButtonsReady = (firstWeighted: boolean, weight: number | ''): boolean =>
  !firstWeighted || (weight !== '' && weight > 0);

/** Never persist an explicit 0 for equipment that always has a real weight — the stepper's floor
 * is 0, but that's "not entered yet", not a true 0 kg set (ROADMAP M1.8 #5). */
export const resolvedWeightKg = (weight: number | '', usesWeight: boolean): number | null =>
  weight === '' || (usesWeight && weight <= 0) ? null : weight;

/** The live (not soft-deleted) log already covering this task, if any — GO_BACK leaves the earlier
 * log in place (WORKOUT_ENGINE §3.2), so re-logging the same task must update it rather than insert
 * a second row for the same (sessionId, itemId, round). `logs` is assumed already session-scoped. */
export const findLiveLog = (logs: SetLog[], itemId: string, round: number): SetLog | undefined =>
  logs.find((l) => l.itemId === itemId && l.round === round);

/** Every log of a workout, grouped by exercise for the "This workout" sheet (WORKOUT_ENGINE §5) —
 * exercises in the order they were first logged, each one's sets kept in logged order. */
export function groupLogsByExercise(logs: SetLog[]): { exerciseId: string; logs: SetLog[] }[] {
  const order: string[] = [];
  const by = new Map<string, SetLog[]>();
  for (const l of logs) {
    if (!by.has(l.exerciseId)) { by.set(l.exerciseId, []); order.push(l.exerciseId); }
    by.get(l.exerciseId)!.push(l);
  }
  return order.map((exerciseId) => ({ exerciseId, logs: by.get(exerciseId)! }));
}

/** A day is a "circuit" day if any of its items carry a circuit group (only Day 1 does today) —
 * used to pick the MET for `workoutKcal` (ROADMAP M2.11). */
export const isCircuitDay = (items: Pick<Item, 'group'>[]): boolean => items.some((i) => i.group != null);

export const fmtTime = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0')}`;
export const fmtDur = (sec: number) => (sec >= 60 && sec % 60 === 0 ? `${sec / 60} min` : `${sec} s`);
export const fmtItem = (it: Pick<Item, 'sets' | 'reps' | 'seconds'>) =>
  it.seconds ? (it.sets > 1 ? `${it.sets} × ${fmtDur(it.seconds)}` : fmtDur(it.seconds)) : `${it.sets} × ${(it.reps ?? []).join('/')}`;

export const MEASURE_KEYS = ['waist', 'hips', 'chest', 'arm', 'thigh', 'neck'] as const;
/** First-vs-last values for the Measurements table (ROADMAP M1.8) — always all five keys, even
 * with no check-ins yet, so the section never disappears; rows just read "–". */
export function measurementRows(first: Checkin | undefined, last: Checkin | undefined) {
  return MEASURE_KEYS.map((key) => {
    const a = first?.[key] ?? null;
    const b = last?.[key] ?? null;
    const delta = a != null && b != null && first !== last ? b - a : null;
    return { key, a, b, delta };
  });
}

export const LB = 0.45359237;
export const toDisplayWeight = (kg: number | null, unit: 'lb' | 'kg') => (kg == null ? null : unit === 'kg' ? kg : kg / LB);
export const fromDisplayWeight = (v: number, unit: 'lb' | 'kg') => (unit === 'kg' ? v : v * LB);

export const CM_PER_IN = 2.54;
/** cm -> whole feet + remaining inches, for the imperial height input (ROADMAP M2.11). */
export const cmToFtIn = (cm: number): { ft: number; in: number } => {
  const totalIn = Math.round(cm / CM_PER_IN);
  return { ft: Math.floor(totalIn / 12), in: totalIn % 12 };
};
export const ftInToCm = (ft: number, inch: number): number => (ft * 12 + inch) * CM_PER_IN;
/** Inches -> cm, for check-in measurements (always stored in inches) used by body-fat math,
 * which is metric (ROADMAP M2.11). */
export const inToCm = (inches: number) => inches * CM_PER_IN;
