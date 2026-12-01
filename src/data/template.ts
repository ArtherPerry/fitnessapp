import type { L10n } from '../lib/types';

type T = { ex: string; sets: number; reps?: number[]; seconds?: number; group?: string | null };
type D = { name: L10n; rest: number; items: T[] };

const r = (ex: string, reps: number[], sets = 3, group: string | null = null): T => ({ ex, sets, reps, group });
const t = (ex: string, seconds: number, sets = 1, group: string | null = null): T => ({ ex, sets, seconds, group });
const C = [20, 16, 12];
const F = [15];

/** Day 1's 1-2-3, 1-2-3 … circuits (WORKOUT_ENGINE §2.1): each run of three is one circuit block. */
const DAY1_CIRCUITS: [string, string[]][] = [
  ['c1', ['bend-and-lift', 'dumbbell-swing', 'lunges']],
  ['c2', ['squat-press', 'wood-chop', 'hay-bailer']],
  ['c3', ['chest-press-machine', 'shoulder-press', 'lat-pulldown-close']],
  ['c4', ['low-row', 'triceps-pushdown', 'biceps-curl']],
];

/** The gym's 10-week weight-loss template (5 days). */
export const TEMPLATE: { name: string; weeks: number; days: D[] } = {
  name: 'Gym template · weight loss',
  weeks: 10,
  days: [
    {
      name: { en: 'Circuit', my: 'ဆက်တိုက်' }, rest: 30,
      items: [t('dynamic-stretch', 300), ...DAY1_CIRCUITS.flatMap(([g, exs]) => exs.map((e) => r(e, C, 3, g)))],
    },
    {
      name: { en: 'Upper body', my: 'အပေါ်ပိုင်း' }, rest: 60,
      items: [t('dynamic-stretch', 300), ...['db-chest-press', 'incline-press-machine', 'lat-pulldown-wide', 'bent-over-row', 'shoulder-press-bb', 'arnold-press-machine', 'triceps-kickback', 'hammer-curl', 'crunch-leg-raise'].map((e) => r(e, F))],
    },
    {
      name: { en: 'Cardio', my: 'နှလုံးအား' }, rest: 30,
      items: [t('warm-up-walk', 600), ...['jumping-jack', 'high-knees', 'squat-high-touch', 'high-knee-clap', 'step-up', 'squat-pick-up', 'mountain-climbers'].map((e) => t(e, 30, 3)), r('burpees', [10]), t('treadmill-or-bike', 900), t('static-stretch', 300)],
    },
    {
      name: { en: 'Lower body', my: 'အောက်ပိုင်း' }, rest: 60,
      items: [t('warm-up-walk', 600), ...['kettlebell-swing', 'db-squat', 'side-lunge', 'leg-press', 'sumo-squat', 'calf-raise', 'sit-up', 'knee-raise'].map((e) => r(e, F))],
    },
    {
      name: { en: 'Full body', my: 'တစ်ကိုယ်လုံး' }, rest: 60,
      items: [t('dynamic-stretch', 300), ...['bend-and-lift-bb', 'kettlebell-swing', 'step-up-db', 'reverse-wood-chop', 'hay-bailer', 'incline-press-machine', 'shoulder-press', 'lat-pulldown-close', 'db-row', 'triceps-pushdown', 'biceps-curl'].map((e) => r(e, F)), t('static-stretch', 600)],
    },
  ],
};

/** Daily nutrition from the gym's diet sheet. */
export const DEFAULT_TARGETS = { kcal: 1500, protein: 124, carbs: 107, fat: 64, waterGlasses: 16 };

export const MEALS = [
  { key: 'breakfast', time: '07:30', kcal: 450, protein: 37 },
  { key: 'lunch', time: '12:30', kcal: 600, protein: 43 },
  { key: 'snack', time: '16:00', kcal: 150, protein: 0 },
  { key: 'dinner', time: '18:30', kcal: 300, protein: 43 },
] as const;

export const PORTIONS: { group: 'protein' | 'carbs' | 'fat'; name: L10n; qty: L10n }[] = [
  { group: 'protein', name: { en: 'Lean meat or fish', my: 'အသား / ငါး (အဆီမပါ)' }, qty: { en: '17 kyattha', my: '၁၇ ကျပ်သား' } },
  { group: 'protein', name: { en: 'Eggs', my: 'ကြက်ဥ' }, qty: { en: '4 whole or 7 whites', my: '၄ လုံး (အကာချည်း ၇ လုံး)' } },
  { group: 'protein', name: { en: 'Milk or yogurt', my: 'နွားနို့ / ဒိန်ချဉ်' }, qty: { en: '2 cups', my: '၂ ခွက်' } },
  { group: 'protein', name: { en: 'Whey protein', my: 'ပရိုတင်း (whey)' }, qty: { en: '1 scoop', my: '၁ ဇွန်း' } },
  { group: 'protein', name: { en: 'Or tofu and beans', my: 'သို့မဟုတ် ပဲပြား / ပဲ' }, qty: { en: '15 kyattha', my: '၁၅ ကျပ်သား' } },
  { group: 'carbs', name: { en: 'Rice or noodles', my: 'ထမင်း / ခေါက်ဆွဲ' }, qty: { en: '1 bowl', my: '၁ ပုဂံ' } },
  { group: 'carbs', name: { en: 'Brown bread', my: 'ပေါင်မုန့် အညို' }, qty: { en: '2 slices', my: '၂ ချပ်' } },
  { group: 'carbs', name: { en: 'Or potato, sweet potato, corn', my: 'သို့မဟုတ် အာလူး / ကန်စွန်းဥ / ပြောင်းဖူး' }, qty: { en: '1', my: '၁ လုံး' } },
  { group: 'carbs', name: { en: 'Fruit (not too sweet)', my: 'အသီး (မချိုလွန်း)' }, qty: { en: '1', my: '၁ လုံး' } },
  { group: 'fat', name: { en: 'Healthy cooking oil', my: 'သန့်စင် ဟင်းချက်ဆီ' }, qty: { en: '5 tsp', my: '၅ လက်ဖက်ရည်ဇွန်း' } },
  { group: 'fat', name: { en: 'Avocado, nuts or seeds', my: 'ထောပတ်သီး / အခွံမာသီး' }, qty: { en: '1 handful', my: '၁ လက်ဆုပ်' } },
];
