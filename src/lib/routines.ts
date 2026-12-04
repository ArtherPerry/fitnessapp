import { builtIn } from './exercises';
import type { Routine } from '../data/routines';
import type { Day, Item } from './types';

/** A routine played through the same engine as a gym day (ROADMAP M2.15 #5) — never written to the
 * `days`/`items` tables; built fresh in memory every time, with stable deterministic ids so the
 * same built-in routine always produces the same item ids across replays. `kind: 'hold'` (only for
 * a yoga routine) flows straight into `buildBlocks` (WORKOUT_ENGINE, ROADMAP M2.15 #3) even though
 * it's not part of the real `Day` type — `useWorkout` only ever forwards the object, never reads
 * `kind` itself, so no change to its signature is needed for this extra field to reach the engine. */
export type RoutineDay = Day & { items: Item[]; kind?: 'hold' };

export function routineToDay(routine: Routine): RoutineDay {
  const dayId = `routine-${routine.id}`;
  const base = { updatedAt: 0, dayId };
  const items: Item[] = routine.kind === 'yoga'
    ? routine.items.map((it, i) => ({
        ...base, id: `${dayId}-${i}`, position: i, exerciseId: it.ex,
        sets: builtIn(it.ex)?.unilateral ? 2 : 1, reps: null, seconds: it.seconds, group: null,
      }))
    : routine.items.map((it, i) => ({
        ...base, id: `${dayId}-${i}`, position: i, exerciseId: it.ex,
        sets: it.sets, reps: it.reps ?? null, seconds: it.seconds ?? null, group: it.group ?? null,
      }));
  return {
    id: dayId, updatedAt: 0, programId: '', dayNo: 0, name: routine.name,
    rest: routine.kind === 'home' ? routine.rest : 0, // unused by hold blocks — M2.15 #3's own fixed durations apply instead
    items,
    ...(routine.kind === 'yoga' ? { kind: 'hold' as const } : {}),
  };
}
