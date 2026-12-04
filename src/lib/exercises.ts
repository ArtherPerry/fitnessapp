import type { Exercise, Lang } from './types';
import { alive, db } from './db';

/** Loaded via dynamic import rather than a static one, so its ~250 translated entries (steps,
 * tips, muscles in two languages) don't bloat the main bundle (ROADMAP M2.15 #2) — mutated in
 * place once loaded, so every existing synchronous reader of `BUILT_IN`/`builtIn()` keeps working
 * unchanged, as long as nothing reads them before `ensureExercisesLoaded()` resolves. `App.tsx`
 * holds all rendering on that promise, the same way it already does for settings (`useApp().ready`). */
export const BUILT_IN: Exercise[] = [];
const byId = new Map<string, Exercise>();

let loadPromise: Promise<void> | null = null;
export function ensureExercisesLoaded(): Promise<void> {
  loadPromise ??= import('../data/exercises.json').then((mod) => {
    const rows = mod.default as Exercise[];
    BUILT_IN.push(...rows);
    for (const e of rows) byId.set(e.id, e);
  });
  return loadPromise;
}

export async function allExercises(): Promise<Exercise[]> {
  await ensureExercisesLoaded();
  const custom = alive(await db.customExercises.toArray()).map((c) => ({ ...c, custom: true, source: 'custom' as const }));
  return [...BUILT_IN, ...custom];
}

export function builtIn(id: string) { return byId.get(id); }

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return byId.get(id) ?? ((await db.customExercises.get(id)) as Exercise | undefined);
}

export const exName = (e: Exercise | undefined, lang: Lang, fallback = '') =>
  e ? (lang === 'my' && e.name.my ? e.name.my : e.name.en) : fallback;

/** First image for thumbnails; prefers the end position, which reads best small. */
export const thumbOf = (e?: Exercise) => e?.images.find((i) => i.pose === 'peak')?.src ?? e?.images[0]?.src ?? null;

export const MUSCLE_LABEL: Record<string, string> = {
  gluteus_maximus: 'glutes', gluteus_medius: 'outer glutes', quadriceps: 'front thighs', hamstrings: 'back of thighs',
  adductors: 'inner thighs', abductors: 'outer hips', calves: 'calves', hip_flexors: 'hip flexors', pectorals: 'chest',
  pectoralis_major: 'chest', deltoids: 'shoulders', anterior_deltoid: 'front shoulders', lateral_deltoid: 'side shoulders',
  posterior_deltoid: 'rear shoulders', triceps: 'back of arms', biceps: 'front of arms', forearms: 'forearms',
  latissimus_dorsi: 'upper back (lats)', rhomboids: 'mid back', trapezius: 'upper back', erector_spinae: 'lower back',
  rectus_abdominis: 'stomach', obliques: 'side of stomach', core: 'core', transverse_abdominis: 'deep core', shoulders: 'shoulders',
};
const MUSCLE_LABEL_MY: Record<string, string> = {
  gluteus_maximus: 'တင်ပါးကြီး', gluteus_medium: 'တင်ပါး (အပြင်)', gluteus_medius: 'တင်ပါး (အပြင်)', quadriceps: 'ပေါင်ရှေ့',
  hamstrings: 'ပေါင်နောက်', adductors: 'ပေါင်အတွင်းဘက်', abductors: 'ခွေးလျှာရိုး (အပြင်ဘက်)', calves: 'ခြေသလုံး',
  hip_flexors: 'ခြင်္သေ့ကိုက်ကြွက်သား', pectorals: 'ရင်ဘတ်', pectoralis_major: 'ရင်ဘတ်', deltoids: 'ပခုံး',
  anterior_deltoid: 'ပခုံးရှေ့', lateral_deltoid: 'ပခုံးဘေး', posterior_deltoid: 'ပခုံးနောက်', triceps: 'လက်မောင်းနောက်',
  biceps: 'လက်မောင်းရှေ့', forearms: 'လက်မောင်းအောက်ပိုင်း', latissimus_dorsi: 'ကျောကျယ် (lats)', rhomboids: 'ကျောအလယ်',
  trapezius: 'ကျောပေါ်ပိုင်း', erector_spinae: 'ကျောအောက်ပိုင်း', rectus_abdominis: 'ဗိုက်သားကြွက်', obliques: 'ဗိုက်ဘေးကြွက်',
  core: 'ကိုယ်ပုံအလယ်ကြွက်သား', transverse_abdominis: 'ဗိုက်အတွင်းကြွက်', shoulders: 'ပခုံး',
};
export const muscle = (m: string, lang: Lang = 'en') =>
  (lang === 'my' ? MUSCLE_LABEL_MY[m] : undefined) ?? MUSCLE_LABEL[m] ?? m.replace(/_/g, ' ');

export const GROUPS = ['legs', 'chest', 'back', 'shoulders', 'arms', 'core', 'cardio', 'full'] as const;

/** Learn's second filter row (ROADMAP M2.15 #1) — orthogonal to muscle group. */
export const COLLECTIONS = ['gym', 'home', 'yoga'] as const;

/** Swap/Busy "Use another exercise" alternatives (ROADMAP M2.14 #1) — never empty as long as
 * *something* in the catalog is related, by widening the search in tiers: same group and kind
 * first (the closest substitute), then the exercise's own easier/harder picks, then anything
 * sharing its primary muscle regardless of kind. Only truly unrelated exercises (no catalog
 * neighbor in any tier) return []; the caller falls back to "do it later" for that case. */
export function swapCandidates(ex: Exercise, all: Exercise[], max = 5): Exercise[] {
  const seen = new Set([ex.id]);
  const result: Exercise[] = [];
  const add = (candidates: (Exercise | undefined)[]) => {
    for (const c of candidates) {
      if (result.length >= max) return;
      if (!c || seen.has(c.id) || !c.images.length) continue;
      seen.add(c.id);
      result.push(c);
    }
  };
  add(all.filter((e) => e.group === ex.group && e.kind === ex.kind));
  const byId = new Map(all.map((e) => [e.id, e]));
  add([ex.easier ? byId.get(ex.easier) : undefined, ex.harder ? byId.get(ex.harder) : undefined]);
  const primary = ex.muscles[0];
  if (primary) add(all.filter((e) => e.muscles[0] === primary));
  return result;
}
