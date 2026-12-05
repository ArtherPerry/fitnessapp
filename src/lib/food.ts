import { MEAL_SPLIT } from './coach';
import { DEFAULT_TARGETS, MEALS } from '../data/template';
import type { FoodLog, MealKey } from './types';

export type Macros = { kcal: number; protein: number; carbs: number; fat: number };

const scale = (m: Macros, n: number): Macros => ({ kcal: m.kcal * n, protein: m.protein * n, carbs: m.carbs * n, fat: m.fat * n });
const add = (a: Macros, b: Macros): Macros => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat });
const round = (m: Macros): Macros => ({ kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat) });

/** The Myanmar curry-rice builder (ROADMAP M2.18 #3, replacing the hand-portion steppers): rice
 * bowls, one curry protein with a piece/egg count and an oil level, and three independent extras
 * toggles. Every constant below is documented with where its number comes from — see
 * `CONTENT.md`'s Plate section for the full sourcing notes and which ones are estimated. */
export type PlateProtein = 'chicken' | 'pork' | 'fish' | 'mutton' | 'beef' | 'egg' | 'tofu' | 'beans';
export type OilLevel = 'light' | 'normal' | 'oily';
export type VegStyle = 'none' | 'boiled' | 'stir-fried';
export type PlateState = {
  riceBowls: number;
  protein: PlateProtein | null;
  /** Pieces (1–4) for every protein except `egg`, where it's eggs (1–3) — same field, the UI just
   * offers a different range depending on which protein is picked. */
  proteinCount: number;
  oil: OilLevel;
  vegetables: VegStyle;
  soup: boolean;
  friedSide: boolean;
};
export const EMPTY_PLATE: PlateState = { riceBowls: 0, protein: null, proteinCount: 1, oil: 'normal', vegetables: 'none', soup: false, friedSide: false };

/** One bowl (ပုဂံ) of cooked white rice — the same figure as `data/foods.ts`'s `white-rice-bowl`
 * entry (USDA FoodData Central; FAO/Myanmar Food Atlas for the bowl weight itself), kept as its
 * own constant here since the Plate builder computes synchronously and shouldn't wait on the
 * Foods dataset's lazy `import()`. */
const RICE_BOWL: Macros = { kcal: 260, protein: 5, carbs: 57, fat: 0 };

/** One piece of curry protein, oil-free — the Oil picker below adds the curry's own cooking oil
 * separately, so these are plain cooked-protein numbers, ~60g (a typical Myanmar curry piece,
 * FAO/Myanmar Food Atlas). Chicken/pork/beef/fish/tofu/beans are the same USDA FoodData Central
 * per-100g values as `data/foods.ts`'s equivalent entries (chicken-thigh, pork-lean, beef-lean,
 * fish-steamed, tofu-plain, lentils-cooked), scaled to a 60g piece; egg is a whole boiled egg,
 * matching `egg-boiled`. Mutton has no equivalent `foods.ts` entry — a generic USDA lean-lamb
 * figure scaled the same way, the one genuinely estimated piece weight in this set (CONTENT.md). */
const PROTEIN_PIECE: Record<PlateProtein, Macros> = {
  chicken: { kcal: 125, protein: 16, carbs: 0, fat: 7 },
  pork: { kcal: 120, protein: 16, carbs: 0, fat: 6 },
  fish: { kcal: 66, protein: 14, carbs: 0, fat: 1 },
  mutton: { kcal: 150, protein: 16, carbs: 0, fat: 10 },
  beef: { kcal: 123, protein: 17, carbs: 0, fat: 6 },
  egg: { kcal: 78, protein: 6, carbs: 1, fat: 5 },
  tofu: { kcal: 46, protein: 5, carbs: 1, fat: 3 },
  beans: { kcal: 69, protein: 5, carbs: 12, fat: 0 },
};

/** Added cooking oil (ROADMAP M2.18 #3) — fat is 9 kcal/g, and cooking oil is effectively all fat. */
const OIL_GRAMS: Record<OilLevel, number> = { light: 5, normal: 10, oily: 20 };
const oilMacros = (level: OilLevel): Macros => { const g = OIL_GRAMS[level]; return { kcal: g * 9, protein: 0, carbs: 0, fat: g }; };

/** The two vegetable-side options (ROADMAP M2.18 #3) — `stir-fried` is the same figure as
 * `data/foods.ts`'s `mixed-vegetables-stir-fry`; `boiled` (no added oil) is a lighter estimate
 * with no direct `foods.ts` equivalent to reuse (CONTENT.md). */
const VEG: Record<Exclude<VegStyle, 'none'>, Macros> = {
  boiled: { kcal: 45, protein: 2, carbs: 8, fat: 0 },
  'stir-fried': { kcal: 110, protein: 3, carbs: 10, fat: 7 },
};
/** A light broth-and-vegetable soup side — estimated, no direct `foods.ts` equivalent (CONTENT.md). */
const SOUP: Macros = { kcal: 30, protein: 1, carbs: 4, fat: 1 };
/** Same figure as `data/foods.ts`'s `pe-kyaw` (fried split-pea fritters, 3 pieces). */
const FRIED_SIDE: Macros = { kcal: 180, protein: 6, carbs: 16, fat: 10 };

/** The plate's total macros, rounded once at the end — oil only counts when a protein is actually
 * picked (it's the curry's cooking oil, not a free-floating ingredient). */
export function plateMacros(state: PlateState): Macros {
  let total: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  if (state.riceBowls > 0) total = add(total, scale(RICE_BOWL, state.riceBowls));
  if (state.protein) {
    total = add(total, scale(PROTEIN_PIECE[state.protein], state.proteinCount));
    total = add(total, oilMacros(state.oil));
  }
  if (state.vegetables !== 'none') total = add(total, VEG[state.vegetables]);
  if (state.soup) total = add(total, SOUP);
  if (state.friedSide) total = add(total, FRIED_SIDE);
  return round(total);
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
