export type Lang = 'en' | 'my';
export type L10n = { en: string; my: string };

export type Exercise = {
  id: string;
  name: L10n;
  equipment: string;
  kind: 'reps' | 'time';
  easier: string | null;
  harder: string | null;
  images: { pose: 'start' | 'peak' | 'main'; src: string }[];
  /** A stand-in picture's caveat (e.g. "Picture shows the cable version") — shown under the Demo
   * picture in Guide/Player, never in thumbnails (CONTENT §2). */
  imageNote?: string;
  summary: string;
  steps: string[];
  tips: string[];
  /** Burmese guide text for the 45 template exercises (ROADMAP M2.10) — Guide/Player use these
   * when lang = my, falling back to the English fields above when absent. */
  summaryMy?: string;
  stepsMy?: string[];
  tipsMy?: string[];
  breathingMy?: string;
  muscles: string[];
  muscles2: string[];
  group: string;
  level: string;
  source: 'repdb' | 'firstrep' | 'custom' | null;
  custom?: boolean;
  /** Learn's Gym/Home/Yoga & stretch filter (ROADMAP M2.15 #1) — 'gym' needs equipment, 'home' is
   * bodyweight reps/cardio, 'yoga' is a stretch/hold/pose. */
  collection: 'gym' | 'home' | 'yoga';
  /** True when the move is done one side at a time — the workout engine's 'hold' blocks split
   * these into Left/Right halves with a "Switch sides" beep at the midpoint (ROADMAP M2.15 #3). */
  unilateral?: boolean;
};

/** Every synced row carries these. updatedAt is client ms; deletedAt marks a soft delete. */
export type Synced = { id: string; updatedAt: number; deletedAt?: number | null };

export type Program = Synced & { name: string; weeks: number; startDate: string };
export type Day = Synced & { programId: string; dayNo: number; name: L10n; rest: number };
export type Item = Synced & {
  dayId: string;
  position: number;
  exerciseId: string;
  sets: number;
  reps: number[] | null;
  seconds: number | null;
  group: string | null;
};
export type Session = Synced & {
  dayId: string;
  startedAt: number;
  endedAt: number | null;
  /** 'partial' = left early with something logged (not via the review "Finish") — kept, but
   * doesn't advance the program and earns no badges, unlike a real 'done' (ROADMAP M2.12 #1). */
  status: 'active' | 'done' | 'partial' | 'abandoned';
  /** Undefined means 'program' (every session before ROADMAP M2.15 #6) — a routine session never
   * advances `nextDayIndex`/`programWeek` and isn't the gym day shown by Today's Stopped-early panel. */
  kind?: 'program' | 'routine';
  routineId?: string | null;
};
export type Rating = 'easy' | 'right' | 'hard';
export type SetLog = Synced & {
  sessionId: string;
  exerciseId: string;
  setNo: number;
  reps: number | null;
  seconds: number | null;
  weightKg: number | null;
  rating: Rating | null;
  swappedFrom: string | null;
  pain: string | null;
  at: number;
  itemId: string | null;
  round: number | null;
  blockId: string | null;
  skipped: boolean;
};
export type Checkin = Synced & {
  date: string;
  weightKg: number | null;
  waist: number | null;
  hips: number | null;
  chest: number | null;
  arm: number | null;
  thigh: number | null;
  /** Neck circumference, inches — only used for the Navy body-fat estimate (ROADMAP M2.11). */
  neck: number | null;
};
export type Daily = Synced & { water: number };
export type CustomExercise = Synced & Omit<Exercise, 'id'>;

export type MealKey = 'breakfast' | 'lunch' | 'snack' | 'dinner';
/** How a meal entry was logged: 'plate' = the Myanmar curry-rice builder (ROADMAP M2.18 #3,
 * replacing the old 'hand' portion steppers), 'food' = a `src/data/foods.ts` search result
 * (`foodId` set), 'quick' = typed kcal/protein with no food reference, 'barcode' = an Open Food
 * Facts lookup (M2.17 #8). */
export type FoodLogKind = 'plate' | 'food' | 'barcode' | 'quick';
export type FoodLog = Synced & {
  date: string;
  meal: MealKey;
  kind: FoodLogKind;
  /** What shows in the meal card — a food name, a built plate description, or the user's own quick-add text. */
  label: string;
  /** Servings for 'food', 1 for 'plate'/'quick'/'barcode'. */
  qty: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  foodId?: string | null;
};

export type FoodMode = 'gym' | 'custom' | 'off' | null;
export type FoodTargets = { kcal: number; protein: number; carbs: number; fat: number; waterGlasses: number };
export type Meal = { key: string; time: string; kcal: number; protein: number };
/** `mode: null` means the user hasn't chosen yet — nothing food-related shows until they do (ROADMAP M1.8). */
export type FoodPlan = { mode: FoodMode; targets: FoodTargets; meals: Meal[] };

export type Settings = Synced & {
  lang: Lang;
  unit: 'lb' | 'kg';
  sound: boolean;
  onboarded: boolean;
  readiness: boolean[];
  heightCm: number | null;
  /** Profile for body estimates (ROADMAP M2.11) — all optional, never guessed. */
  birthYear: number | null;
  sex: 'male' | 'female' | null;
  activity: 'light' | 'moderate' | 'active';
  food: FoodPlan;
  /** The add-meal sheet's "Favourites" in the Foods tab (ROADMAP M2.17 #4) — ids into
   * `src/data/foods.ts`. Undefined (every pre-existing settings row) means none yet. */
  favoriteFoodIds?: string[];
  /** "Portions only" — hides kcal/protein/carbs/fat numbers on the Food tab (ROADMAP M2.17 #4). */
  foodPortionsOnly?: boolean;
};

export const SYNC_TABLES = ['programs', 'days', 'items', 'sessions', 'setLogs', 'checkins', 'daily', 'customExercises', 'settings', 'foodLogs'] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];
