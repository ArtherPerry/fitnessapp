import type { Food } from '../data/foods';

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

/** Case-insensitive substring match on either language — empty query matches nothing (the Foods
 * tab shows Recent/Favourites instead until the user actually searches). */
export function searchFoods(query: string): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return FOODS.filter((f) => f.name.en.toLowerCase().includes(q) || f.name.my.includes(query.trim()));
}
