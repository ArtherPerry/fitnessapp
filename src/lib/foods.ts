import type { Food } from '../data/foods';

/** The Foods tab's browse chips (ROADMAP M2.18 #2) — defined here, not in `data/foods.ts`, even
 * though `Food.category` lives there: this file is imported statically (for `ensureFoodsLoaded`
 * etc.) wherever the Foods tab renders, and a *value* import of anything from `data/foods.ts`
 * there would pull the whole ~80-entry dataset into that static chunk, defeating the dynamic
 * `import()` below. `data/foods.ts` imports `FoodCategory` back from here, but only as a type
 * (`import type`), which is fully erased — so there's no real runtime cycle. */
export const FOOD_CATEGORIES = ['rice-curry', 'noodles', 'tea-shop', 'snacks-sweets', 'drinks', 'fruit', 'basics'] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

/** Loaded via dynamic import, not a static one, same reasoning as `lib/exercises.ts`'s
 * `BUILT_IN`/`ensureExercisesLoaded` (ROADMAP M2.15 #2, M2.17 #4) — the Food tab's own screen
 * chunk shouldn't carry all ~80 entries' worth of bilingual names/sources just to show today's
 * totals; it's only needed once the add sheet's Foods tab is actually opened. */
export const FOODS: Food[] = [];
const byId = new Map<string, Food>();

let loadPromise: Promise<void> | null = null;
export function ensureFoodsLoaded(): Promise<void> {
  loadPromise ??= import('../data/foods').then((mod) => {
    FOODS.push(...mod.FOODS);
    for (const f of mod.FOODS) byId.set(f.id, f);
  });
  return loadPromise;
}

export function foodById(id: string): Food | undefined {
  return byId.get(id);
}

const splitWords = (text: string): string[] => text.toLowerCase().split(/[\s,()·\-]+/).filter(Boolean);

/** How well `query` matches `text` (ROADMAP M2.18 #1 — fixes a plain "includes" search, which
 * ranked "Caprice salad" above "Fried rice" for a "rice" query): 0 = the text starts with the
 * query, 1 = some word in the text starts with it, 2 = it's only a mid-word substring, `null` = no
 * match (or an empty query, which matches nothing). Word boundaries are found by splitting on
 * whitespace/punctuation rather than a regex `\b`, since Burmese script has no reliable word
 * boundary of its own — this still catches "Fried rice" for "rice" in either language. */
export function matchRank(text: string, query: string): number | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const t = text.toLowerCase();
  if (t.startsWith(q)) return 0;
  if (splitWords(t).some((w) => w.startsWith(q))) return 1;
  if (t.includes(q)) return 2;
  return null;
}

/** Best (lowest) rank across a food's English and Burmese names. */
function foodRank(food: Food, query: string): number | null {
  const ranks = [matchRank(food.name.en, query), matchRank(food.name.my, query)].filter((r): r is number => r != null);
  return ranks.length ? Math.min(...ranks) : null;
}

/** Matches and ranks a food list against a query — exported separately from `searchFoods` so
 * tests can check the ranking with synthetic fixtures instead of the real (and evolving) `FOODS`
 * dataset. Ties within the same rank sort alphabetically by English name, for a stable order. */
export function rankFoods(foods: Food[], query: string): Food[] {
  if (!query.trim()) return [];
  return foods
    .map((f) => ({ f, rank: foodRank(f, query) }))
    .filter((x): x is { f: Food; rank: number } => x.rank != null)
    .sort((a, b) => a.rank - b.rank || a.f.name.en.localeCompare(b.f.name.en))
    .map((x) => x.f);
}

export function searchFoods(query: string): Food[] {
  return rankFoods(FOODS, query);
}

/** Every food in a category, alphabetically — the Foods tab's browse chips (ROADMAP M2.18 #2). */
export function foodsByCategory(foods: Food[], category: FoodCategory): Food[] {
  return foods.filter((f) => f.category === category).sort((a, b) => a.name.en.localeCompare(b.name.en));
}
