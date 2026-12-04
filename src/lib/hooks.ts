import { useLiveQuery } from 'dexie-react-hooks';
import { alive, db, programDays, todayKey } from './db';
import { allExercises } from './exercises';
import { nextDayIndex, programWeek } from './coach';
import type { Exercise } from './types';

export function useProgram() {
  return useLiveQuery(async () => {
    const days = await programDays();
    const program = alive(await db.programs.toArray())[0];
    const sessions = alive(await db.sessions.toArray());
    // A routine session never advances the program — it isn't one of its days (ROADMAP M2.15 #6).
    const done = sessions.filter((s) => s.status === 'done' && s.kind !== 'routine').sort((a, b) => a.startedAt - b.startedAt);
    const next = nextDayIndex(done.length, days.length);
    return { program, days, done, next, week: programWeek(done.length, days.length || 5, program?.weeks ?? 10) };
  }, []);
}

export function useExercises(): Map<string, Exercise> | undefined {
  return useLiveQuery(async () => new Map((await allExercises()).map((e) => [e.id, e])), []);
}

export function useDaily() {
  return useLiveQuery(async () => (await db.daily.get(todayKey())) ?? { id: todayKey(), water: 0, portions: [], updatedAt: 0 }, []);
}
