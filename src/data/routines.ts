import type { L10n } from '../lib/types';

/** A reps/time exercise in a 'home' routine — same shape as `template.ts`'s items, played through
 * ordinary straight/circuit engine blocks. */
export type RoutineRepItem = { ex: string; sets: number; reps?: number[]; seconds?: number; group?: string | null };
/** A pose in a 'yoga' routine — held for `seconds`; a unilateral exercise automatically gets a
 * Left/Right split from its own `Exercise.unilateral` flag (WORKOUT_ENGINE, ROADMAP M2.15 #3), so
 * routines never need to say so themselves. */
export type RoutineHoldItem = { ex: string; seconds: number };

export type Routine =
  | { id: string; name: L10n; kind: 'home'; minutes: number; items: RoutineRepItem[] }
  | { id: string; name: L10n; kind: 'yoga'; minutes: number; items: RoutineHoldItem[] };

const r = (ex: string, reps: number[], sets = 3, group: string | null = null): RoutineRepItem => ({ ex, sets, reps, group });
const t = (ex: string, seconds: number, sets = 1, group: string | null = null): RoutineRepItem => ({ ex, sets, seconds, group });
const h = (ex: string, seconds: number): RoutineHoldItem => ({ ex, seconds });

/** Built-in home workouts and yoga/stretch sequences (ROADMAP M2.15 #4, CONTENT.md §6) — no gym
 * equipment needed for any of them. */
export const ROUTINES: Routine[] = [
  {
    id: 'home-a', name: { en: 'Home A · Full body', my: 'အိမ် A · တစ်ကိုယ်လုံး' }, kind: 'home', minutes: 30,
    items: [
      t('march', 300),
      r('bodyweight-squat', [15]),
      r('knee-push-up', [10]),
      r('glute-bridge', [15]),
      r('reverse-lunge', [10]),
      r('superman', [10]),
      t('plank', 25, 3),
      // Cool-down: a subset of the after-gym stretch sequence.
      t('standing-quad-stretch', 30),
      t('standing-forward-fold', 30),
      t('seated-forward-fold', 30),
    ],
  },
  {
    id: 'home-b', name: { en: 'Home B · Sweat circuit', my: 'အိမ် B · ချွေးထွက် ဆက်တိုက်' }, kind: 'home', minutes: 20,
    // One circuit, 3 rounds — the engine's existing 15 s station transition and this day's own 60 s
    // round rest already match the spec exactly, so nothing custom is needed beyond `rest: 60`
    // on the synthetic WorkoutDay built when a routine starts (ROADMAP M2.15 #5).
    items: ['jumping-jack', 'bodyweight-squat', 'incline-push-up', 'mountain-climbers', 'glute-bridge', 'dead-bug']
      .map((ex) => t(ex, 30, 3, 'c1')),
  },
  {
    id: 'home-c', name: { en: 'Home C · Core & glutes', my: 'အိမ် C · ဗိုက်နှင့် တင်ပါး' }, kind: 'home', minutes: 18,
    items: [
      r('bird-dog', [8], 3),
      r('dead-bug', [8], 3),
      t('side-plank', 20, 3),
      r('fire-hydrant', [12], 3),
      r('single-leg-glute-bridge', [10], 3),
      r('side-lying-hip-abduction', [12], 3),
    ],
  },
  {
    id: 'yoga-after-gym', name: { en: 'Yoga · After the gym', my: 'ယောဂ · ဂျင်မ်ပြီးနောက်' }, kind: 'yoga', minutes: 10,
    items: ['standing-quad-stretch', 'standing-forward-fold', 'low-lunge', 'pigeon-stretch', 'seated-forward-fold', 'supine-spinal-twist', 'childs-pose']
      .map((ex) => h(ex, 30)),
  },
  {
    id: 'yoga-morning', name: { en: 'Yoga · Morning flow', my: 'ယောဂ · မနက်ခင်း' }, kind: 'yoga', minutes: 15,
    items: ['cat-cow', 'childs-pose', 'downward-dog', 'low-lunge', 'warrior-one', 'warrior-two', 'triangle-pose', 'tree-pose', 'mountain-pose']
      .map((ex) => h(ex, 30)),
  },
  {
    id: 'yoga-mobility', name: { en: 'Yoga · Mobility', my: 'ယောဂ · အဆစ်အပြော် ချိန်ညှိခြင်း' }, kind: 'yoga', minutes: 20,
    items: ['worlds-greatest-stretch', '90-90-switch', 'thread-the-needle', 'garland-pose', 'lizard-stretch', 'pigeon-stretch', 'cobra-stretch', 'seated-straddle-stretch', 'happy-baby', 'legs-up-the-wall']
      .map((ex) => h(ex, 45)),
  },
  {
    id: 'yoga-evening', name: { en: 'Yoga · Evening wind-down', my: 'ယောဂ · ညချမ်း အနားယူ' }, kind: 'yoga', minutes: 18,
    items: [
      ...['childs-pose', 'cat-cow', 'reclined-butterfly', 'supine-spinal-twist', 'knee-to-chest-stretch', 'legs-up-the-wall'].map((ex) => h(ex, 60)),
      h('savasana', 180),
    ],
  },
];
