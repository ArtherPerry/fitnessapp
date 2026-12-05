/** Hand-portion estimation (ROADMAP M2.17 #2) — a palm of protein, a cupped handful of carbs, a
 * fist of vegetables, a thumb of fat, each a rough visual serving size rather than a weighed
 * amount. Only the protein portion varies by sex (a woman's palm is a smaller reference serving);
 * carbs/veg/fat are the same for everyone. `sex: null` (not given) uses the male values — the one
 * place in this estimate that needs *some* default rather than returning null, since the whole
 * point is a quick visual log, not a blocked screen; every other body estimate in `lib/body.ts`
 * returns null instead of guessing because those feed real suggestions, not a quick tap. */

import { MEAL_SPLIT } from './coach';
import { DEFAULT_TARGETS, MEALS } from '../data/template';
import type { FoodLog, MealKey } from './types';

export type Sex = 'male' | 'female';
export type HandPortionKind = 'protein' | 'carbs' | 'veg' | 'fat';
export type Macros = { kcal: number; protein: number; carbs: number; fat: number };
/** Portion counts, in half-steps (0.5, 1, 1.5, …). */
export type HandPortions = Record<HandPortionKind, number>;

const PALM_PROTEIN: Record<Sex, Macros> = {
  male: { kcal: 130, protein: 24, carbs: 0, fat: 0 },
  female: { kcal: 110, protein: 20, carbs: 0, fat: 0 },
};
const CUPPED_CARBS: Macros = { kcal: 110, protein: 0, carbs: 25, fat: 0 };
const FIST_VEG: Macros = { kcal: 25, protein: 0, carbs: 0, fat: 0 };
const THUMB_FAT: Macros = { kcal: 90, protein: 0, carbs: 0, fat: 9 };

/** The per-portion macros for each of the four hand groups, for this sex (male default when not given). */
export function handPortionMacros(sex: Sex | null): Record<HandPortionKind, Macros> {
  return { protein: PALM_PROTEIN[sex ?? 'male'], carbs: CUPPED_CARBS, veg: FIST_VEG, fat: THUMB_FAT };
}

const scale = (m: Macros, n: number): Macros => ({ kcal: m.kcal * n, protein: m.protein * n, carbs: m.carbs * n, fat: m.fat * n });
const add = (a: Macros, b: Macros): Macros => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat });
const round = (m: Macros): Macros => ({ kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat) });

/** Total macros for a meal's four hand-portion steppers, rounded to whole numbers for display and
 * logging — half-portion steps (e.g. 1.5 cupped carbs) don't always land on a whole gram per group. */
export function handPortionsTotal(portions: HandPortions, sex: Sex | null): Macros {
  const per = handPortionMacros(sex);
  const kinds: HandPortionKind[] = ['protein', 'carbs', 'veg', 'fat'];
  return round(kinds.reduce((total, k) => add(total, scale(per[k], portions[k])), { kcal: 0, protein: 0, carbs: 0, fat: 0 }));
}

/** Food tab (ROADMAP M2.17 #4) — today's totals, meal cards, "Same as yesterday", Recent foods. */

export function sumMacros(items: Pick<FoodLog, 'kcal' | 'protein' | 'carbs' | 'fat'>[]): Macros {
  return items.reduce((a, b) => add(a, b), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}

/** One calendar day back from a `YYYY-MM-DD` string — pure string math, no `Date`-vs-timezone
 * surprises from `db.ts`'s `todayKey(d: Date)`, since this never takes "now" as an input. */
export function yesterdayKey(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The rows "Same as yesterday" should create for this meal — plain data, no `id`/`updatedAt`; the
 * caller `save()`s each one. Empty if yesterday had nothing logged for this meal. */
export function sameAsYesterday(logs: FoodLog[], meal: MealKey, today: string): Omit<FoodLog, 'id' | 'updatedAt'>[] {
  const y = yesterdayKey(today);
  return logs
    .filter((l) => l.date === y && l.meal === meal && !l.deletedAt)
    .map((l) => ({ date: today, meal, kind: l.kind, label: l.label, qty: l.qty, kcal: l.kcal, protein: l.protein, carbs: l.carbs, fat: l.fat, foodId: l.foodId }));
}

/** A one-tap "Gym {meal}" log entry (ROADMAP M2.17 #5), replacing the old portion checklist in
 * gym mode: kcal/protein come straight from `template.ts`'s `MEALS` (the gym's own diet sheet
 * numbers for that meal — exact, not derived); carbs/fat aren't broken out per meal anywhere in
 * the source data, so they're split from the day's `DEFAULT_TARGETS` by the same `MEAL_SPLIT`
 * ratio `coach.ts#splitMeals` already uses for a custom plan's meals. */
export function gymMealMacros(meal: MealKey): Macros {
  const m = MEALS.find((x) => x.key === meal);
  const share = MEAL_SPLIT[meal] ?? 0;
  return {
    kcal: m?.kcal ?? 0,
    protein: m?.protein ?? 0,
    carbs: Math.round(DEFAULT_TARGETS.carbs * share),
    fat: Math.round(DEFAULT_TARGETS.fat * share),
  };
}

/** A day "counts" as logged with at least 2 distinct meals (ROADMAP M2.17 #6) — a single quick
 * entry isn't enough to trust the day's totals for a streak or an average. */
export function isDayLogged(logs: FoodLog[], date: string): boolean {
  const meals = new Set(logs.filter((l) => l.date === date && !l.deletedAt).map((l) => l.meal));
  return meals.size >= 2;
}

/** Consecutive logged days counting back from `today` (ROADMAP M2.17 #6), mirroring
 * `badges.ts#weeklyStreak`'s leniency on the current period: if today itself isn't logged yet
 * (the day isn't over), that alone doesn't break the streak — any earlier gap does. */
export function loggingStreak(logs: FoodLog[], today: string): number {
  let streak = 0;
  let cursor = today;
  for (;;) {
    if (isDayLogged(logs, cursor)) streak++;
    else if (cursor !== today) break;
    cursor = yesterdayKey(cursor);
  }
  return streak;
}

/** Average macros per logged day over the last `days` days up to and including `today`
 * (ROADMAP M2.17 #6) — unlogged days in the window are skipped rather than counted as zero, so a
 * few busy days that got skipped don't drag the average down. `null` with nothing logged in the
 * window at all, so callers can fall back to a target-based estimate instead of showing a zero. */
export function recentIntakeAverage(logs: FoodLog[], today: string, days: number): { avg: Macros; loggedDays: number } | null {
  let cursor = today;
  let loggedDays = 0;
  let total: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (let i = 0; i < days; i++) {
    if (isDayLogged(logs, cursor)) {
      loggedDays++;
      total = add(total, sumMacros(logs.filter((l) => l.date === cursor && !l.deletedAt)));
    }
    cursor = yesterdayKey(cursor);
  }
  if (loggedDays === 0) return null;
  return { loggedDays, avg: round(scale(total, 1 / loggedDays)) };
}

/** Distinct `foodId`s from `kind: 'food'` logs, most recently logged first — the add sheet's
 * "Recent" list, needing no storage of its own since the user's own history already has it.
 * Default 10 (ROADMAP M2.18 #2 — the Foods tab's spec). */
export function recentFoodIds(logs: FoodLog[], limit = 10): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of [...logs].sort((a, b) => b.updatedAt - a.updatedAt)) {
    if (l.kind !== 'food' || !l.foodId || seen.has(l.foodId)) continue;
    seen.add(l.foodId);
    out.push(l.foodId);
    if (out.length >= limit) break;
  }
  return out;
}
