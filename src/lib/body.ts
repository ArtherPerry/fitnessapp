/** Body estimates (ROADMAP M2.11) — every function returns `null` the moment an input it needs is
 * missing. Nothing here guesses a default for a missing height/age/sex/activity; the screen is
 * responsible for showing "add your profile" instead of a number when that happens. */

import type { Checkin, Session } from './types';

export type Sex = 'male' | 'female';
export type Activity = 'light' | 'moderate' | 'active';
export type BmiCategory = 'under' | 'normal' | 'overweight' | 'obese';
export type WorkoutKind = 'circuit' | 'straight';

export function bmi(kg: number | null, cm: number | null): number | null {
  if (kg == null || cm == null || cm <= 0) return null;
  const m = cm / 100;
  return kg / (m * m);
}

/** Asian cut-offs (lower than the WHO general-population ones) — 18.5–22.9 normal, 23–24.9
 * overweight, 25+ obese. */
export function bmiCategory(bmiValue: number | null): BmiCategory | null {
  if (bmiValue == null) return null;
  if (bmiValue < 18.5) return 'under';
  if (bmiValue < 23) return 'normal';
  if (bmiValue < 25) return 'overweight';
  return 'obese';
}

/** Mifflin-St Jeor. */
export function bmr(kg: number | null, cm: number | null, age: number | null, sex: Sex | null): number | null {
  if (kg == null || cm == null || age == null || sex == null) return null;
  const base = 10 * kg + 6.25 * cm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

/** Light = 1.375 (exercise 1–3 days/week), moderate = 1.55 (3–5 days/week), active = 1.725 (6–7
 * days/week) (ROADMAP M2.13 #2). */
const ACTIVITY_FACTOR: Record<Activity, number> = { light: 1.375, moderate: 1.55, active: 1.725 };

/** Average days/week with a *done* session over the last 28 days (4 weeks), bucketed to an
 * Activity. Multiple sessions on the same day count once. Never overrides an existing choice —
 * callers only use this to suggest, not to silently change `settings.activity`. */
export function suggestActivity(sessions: Pick<Session, 'status' | 'startedAt'>[], now = Date.now()): Activity {
  const cutoff = now - 28 * 24 * 60 * 60 * 1000;
  const days = new Set(
    sessions
      .filter((s) => s.status === 'done' && s.startedAt >= cutoff && s.startedAt <= now)
      .map((s) => { const d = new Date(s.startedAt); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }),
  );
  const perWeek = days.size / 4;
  if (perWeek >= 6) return 'active';
  if (perWeek >= 3) return 'moderate';
  return 'light';
}

export function tdee(bmrValue: number | null, activity: Activity | null): number | null {
  if (bmrValue == null || activity == null) return null;
  return bmrValue * ACTIVITY_FACTOR[activity];
}

/** tdee - 500, rounded to the nearest 50, never below 1500 kcal (male) / 1200 kcal (female) —
 * a floor below which a daily target stops being safe to suggest unsupervised. */
export function lossTarget(tdeeValue: number | null, sex: Sex | null): number | null {
  if (tdeeValue == null || sex == null) return null;
  const floor = sex === 'male' ? 1500 : 1200;
  return Math.max(floor, Math.round((tdeeValue - 500) / 50) * 50);
}

/** 1.6 g/kg of body weight, rounded to the nearest 5 g, capped at 180 g — a safe daily upper
 * suggestion for a beginner lifter without needing a dietitian's sign-off (ROADMAP M2.13 #5). */
export function proteinTarget(kg: number | null): number | null {
  if (kg == null) return null;
  return Math.min(180, Math.round((1.6 * kg) / 5) * 5);
}

const MET: Record<WorkoutKind, number> = { circuit: 5.0, straight: 3.5 };

export function workoutKcal(kg: number | null, hours: number | null, kind: WorkoutKind): number | null {
  if (kg == null || hours == null) return null;
  return Math.round((MET[kind] * kg * hours) / 10) * 10;
}

export function waistToHeightRatio(waistCm: number | null, heightCm: number | null): number | null {
  if (waistCm == null || heightCm == null || heightCm <= 0) return null;
  return waistCm / heightCm;
}

/** Asian-specific waist circumference cut-off for central-obesity risk (ROADMAP M2.13 #6) —
 * lower than the general-population 94/80 cm WHO figures. */
const ASIAN_WAIST_LIMIT_CM: Record<Sex, number> = { male: 90, female: 80 };
export function asianWaistLimitCm(sex: Sex | null): number | null {
  return sex == null ? null : ASIAN_WAIST_LIMIT_CM[sex];
}

/** US Navy body-fat %, metric. Male needs waist + neck + height; female also needs hips. */
export function bodyFatNavy(input: { waistCm: number | null; neckCm: number | null; heightCm: number | null; sex: Sex | null; hipsCm?: number | null }): number | null {
  const { waistCm, neckCm, heightCm, sex } = input;
  if (waistCm == null || neckCm == null || heightCm == null || sex == null) return null;
  if (sex === 'male') {
    const denom = 1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm);
    return 495 / denom - 450;
  }
  if (input.hipsCm == null) return null;
  const denom = 1.29579 - 0.35004 * Math.log10(waistCm + input.hipsCm - neckCm) + 0.221 * Math.log10(heightCm);
  return 495 / denom - 450;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgoOf = (date: string, now: number) => Math.floor((now - new Date(`${date}T00:00:00`).getTime()) / DAY_MS);

/** Weight trend (ROADMAP M2.13 #4) — never a prediction, only a look back at what already
 * happened. All kg; display conversion is the caller's job. */

/** Average weight of every check-in in the trailing 7 days (today inclusive). Reduces to a single
 * value for someone who only weighs in weekly, same as the spec asks. */
export function sevenDayAverageKg(checkins: Pick<Checkin, 'date' | 'weightKg'>[], now = Date.now()): number | null {
  const inRange = checkins.filter((c) => c.weightKg != null && daysAgoOf(c.date, now) >= 0 && daysAgoOf(c.date, now) < 7);
  if (!inRange.length) return null;
  return inRange.reduce((sum, c) => sum + c.weightKg!, 0) / inRange.length;
}

/** `weeks` trailing 7-day buckets, oldest first — index `weeks-1` is the current week (days 0–6
 * ago), index 0 is `weeks` weeks back. `null` for any week with no check-in. */
export function weeklyWeightAverages(checkins: Pick<Checkin, 'date' | 'weightKg'>[], weeks: number, now = Date.now()): (number | null)[] {
  const buckets: number[][] = Array.from({ length: weeks }, () => []);
  for (const c of checkins) {
    if (c.weightKg == null) continue;
    const daysAgo = daysAgoOf(c.date, now);
    if (daysAgo < 0) continue;
    const weekIndexFromNow = Math.floor(daysAgo / 7);
    if (weekIndexFromNow >= weeks) continue;
    buckets[weeks - 1 - weekIndexFromNow].push(c.weightKg);
  }
  return buckets.map((b) => (b.length ? b.reduce((a, v) => a + v, 0) / b.length : null));
}

/** kg change per week, from the slope between the first and last *known* week in `weekAverages`
 * (oldest-first, as returned by `weeklyWeightAverages`) — null with fewer than two known points. */
export function weeklyChangeKg(weekAverages: (number | null)[]): number | null {
  const known = weekAverages.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => x.v != null);
  if (known.length < 2) return null;
  const first = known[0], last = known[known.length - 1];
  const weeksBetween = last.i - first.i;
  return weeksBetween === 0 ? null : (last.v - first.v) / weeksBetween;
}

/** True at -0.1 kg/week or better (flat or gaining) — the point past which a custom plan's deficit
 * is no longer showing up on the scale, so the app offers to tighten it (ROADMAP M2.13 #4). Never
 * fires without an actual trend to judge. */
export function isWeightSteady(changeKgPerWeek: number | null): boolean {
  return changeKgPerWeek != null && changeKgPerWeek >= -0.1;
}
