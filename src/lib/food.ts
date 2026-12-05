/** Hand-portion estimation (ROADMAP M2.17 #2) — a palm of protein, a cupped handful of carbs, a
 * fist of vegetables, a thumb of fat, each a rough visual serving size rather than a weighed
 * amount. Only the protein portion varies by sex (a woman's palm is a smaller reference serving);
 * carbs/veg/fat are the same for everyone. `sex: null` (not given) uses the male values — the one
 * place in this estimate that needs *some* default rather than returning null, since the whole
 * point is a quick visual log, not a blocked screen; every other body estimate in `lib/body.ts`
 * returns null instead of guessing because those feed real suggestions, not a quick tap. */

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
