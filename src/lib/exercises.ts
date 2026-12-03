import raw from '../data/exercises.json';
import type { Exercise, Lang } from './types';
import { alive, db } from './db';

export const BUILT_IN: Exercise[] = raw as Exercise[];
const byId = new Map(BUILT_IN.map((e) => [e.id, e]));

export async function allExercises(): Promise<Exercise[]> {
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
