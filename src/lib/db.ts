import Dexie, { type Table } from 'dexie';
import type { Checkin, CustomExercise, Daily, Day, FoodLog, Item, Program, Session, SetLog, Settings, SyncTable } from './types';
import type { WorkoutState } from './workout/types';
import type { ScannedProduct } from './barcode';
import { TEMPLATE, DEFAULT_TARGETS, MEALS } from '../data/template';

export type OutboxEntry = { seq?: number; table: SyncTable; rowId: string };
export type Meta = { key: string; value: unknown };
export type Media = { id: string; blob: Blob; updatedAt: number };
/** Single row, id 'current'. Local only (device-specific) — see SYSTEM_DESIGN §4/§5. */
export type ActiveWorkout = WorkoutState & { id: string };
/** A barcode lookup result cached by barcode (ROADMAP M2.17 #8) — local only, never synced: it's
 * just a cache of a public database's data, not something to carry across devices or back up. */
export type BarcodeCacheRow = ScannedProduct & { cachedAt: number };

export class FirstRepDB extends Dexie {
  programs!: Table<Program, string>;
  days!: Table<Day, string>;
  items!: Table<Item, string>;
  sessions!: Table<Session, string>;
  setLogs!: Table<SetLog, string>;
  checkins!: Table<Checkin, string>;
  daily!: Table<Daily, string>;
  customExercises!: Table<CustomExercise & { id: string }, string>;
  settings!: Table<Settings, string>;
  foodLogs!: Table<FoodLog, string>;
  outbox!: Table<OutboxEntry, number>;
  meta!: Table<Meta, string>;
  media!: Table<Media, string>;
  activeWorkout!: Table<ActiveWorkout, string>;
  barcodeCache!: Table<BarcodeCacheRow, string>;

  constructor(name = 'firstrep') {
    super(name);
    this.version(1).stores({
      programs: 'id, updatedAt',
      days: 'id, programId, dayNo, updatedAt',
      items: 'id, dayId, position, updatedAt',
      sessions: 'id, dayId, startedAt, status, updatedAt',
      setLogs: 'id, sessionId, exerciseId, at, updatedAt',
      checkins: 'id, date, updatedAt',
      daily: 'id, updatedAt',
      customExercises: 'id, updatedAt',
      settings: 'id, updatedAt',
      outbox: '++seq, table, rowId',
      meta: 'key',
      media: 'id',
    });
    this.version(2).stores({
      setLogs: 'id, sessionId, exerciseId, itemId, at, updatedAt',
      activeWorkout: 'id',
    }).upgrade(async (tx) => {
      // Day 1 groups (WORKOUT_ENGINE §2.1) only where the plan still matches the template —
      // checked per item, so one edited exercise doesn't cost its untouched siblings their group.
      const day1Ids = new Set((await tx.table('days').toArray()).filter((d: Day) => d.dayNo === 1).map((d: Day) => d.id));
      const day1Template = TEMPLATE.days[0].items;
      await tx.table('items').toCollection().modify((it: Item) => {
        const tmpl = day1Ids.has(it.dayId) ? day1Template[it.position] : undefined;
        it.group = tmpl && tmpl.ex === it.exerciseId ? tmpl.group ?? null : null;
      });
      await tx.table('setLogs').toCollection().modify((l: SetLog) => {
        l.itemId = null;
        l.round = l.setNo - 1;
        l.blockId = null;
        l.skipped = false;
      });
    });
    this.version(3).stores({}).upgrade(async (tx) => {
      // Pre-M1.8 everyone silently got the gym's targets with no choice — mode: null puts that
      // choice in front of them (Food tab / onboarding) instead of carrying it forward as chosen.
      await tx.table('settings').toCollection().modify((s: Settings & { targets?: Settings['food']['targets'] }) => {
        s.food = { mode: null, targets: s.targets ?? { ...DEFAULT_TARGETS }, meals: MEALS.map((m) => ({ ...m })) };
        delete s.targets;
      });
    });
    this.version(4).stores({}).upgrade(async (tx) => {
      // Profile fields for body estimates (ROADMAP M2.11) — nothing guessed, so birthYear/sex
      // default to "not given" and only activity gets a real default (every tdee needs one).
      await tx.table('settings').toCollection().modify((s: Settings) => {
        s.birthYear = null;
        s.sex = null;
        s.activity = 'light';
      });
      await tx.table('checkins').toCollection().modify((c: Checkin) => { c.neck = null; });
    });
    // Replaces the old tick-box portion checklist with real logged meals (ROADMAP M2.17 #1) —
    // existing `daily.portions` arrays are harmless leftover data, left in place unread rather
    // than migrated; they were checkboxes, not something worth preserving.
    this.version(5).stores({
      foodLogs: 'id, date, meal, updatedAt',
    });
    // Local-only cache of Open Food Facts lookups by barcode (ROADMAP M2.17 #8) — not a sync
    // table, so it's keyed by `barcode` directly rather than a `uid()` id.
    this.version(6).stores({
      barcodeCache: 'barcode, cachedAt',
    });
  }
}

export let db = new FirstRepDB();
/** Tests swap in a fresh database. */
export function useDatabase(next: FirstRepDB) { db = next; }

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Write a row locally and queue it for sync. */
export async function save<T extends { id: string }>(table: SyncTable, row: T): Promise<T & { updatedAt: number }> {
  const next = { ...row, updatedAt: Date.now() };
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await db.table(table).put(next);
    await db.outbox.add({ table, rowId: next.id });
  });
  return next;
}

/** Soft delete so the deletion syncs like any other change. */
export async function remove(table: SyncTable, id: string) {
  const row = await db.table(table).get(id);
  if (row) await save(table, { ...row, deletedAt: Date.now() });
}

export const alive = <T extends { deletedAt?: number | null }>(rows: T[]) => rows.filter((r) => !r.deletedAt);

export const SETTINGS_ID = 'me';
export const defaultSettings = (): Settings => ({
  id: SETTINGS_ID, updatedAt: 0, lang: 'en', unit: 'lb', sound: true, onboarded: false,
  readiness: [false, false, false, false, false], heightCm: null,
  birthYear: null, sex: null, activity: 'light',
  food: { mode: null, targets: { ...DEFAULT_TARGETS }, meals: MEALS.map((m) => ({ ...m })) },
});

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get(SETTINGS_ID)) ?? defaultSettings();
}
export async function updateSettings(patch: Partial<Settings>) {
  const cur = await getSettings();
  return save('settings', { ...cur, ...patch });
}

/** Create the gym template program if none exists. */
let ensuring: Promise<string> | null = null;
export function ensureProgram(): Promise<string> {
  // One shared promise so parallel callers never install the template twice.
  ensuring ??= (async () => {
    const existing = alive(await db.programs.toArray());
    return existing.length ? existing[0].id : installTemplate();
  })().finally(() => { ensuring = null; });
  return ensuring;
}

export async function installTemplate(): Promise<string> {
  const programId = uid();
  await save('programs', { id: programId, name: TEMPLATE.name, weeks: TEMPLATE.weeks, startDate: todayKey() } as Program);
  for (const [i, d] of TEMPLATE.days.entries()) {
    const dayId = uid();
    await save('days', { id: dayId, programId, dayNo: i + 1, name: d.name, rest: d.rest } as Day);
    for (const [p, it] of d.items.entries()) {
      await save('items', {
        id: uid(), dayId, position: p, exerciseId: it.ex, sets: it.sets,
        reps: it.reps ?? null, seconds: it.seconds ?? null, group: it.group ?? null,
      } as Item);
    }
  }
  return programId;
}

/** Replace the current program with a fresh copy of the template; history is kept. */
export async function resetToTemplate() {
  for (const p of alive(await db.programs.toArray())) await remove('programs', p.id);
  for (const d of alive(await db.days.toArray())) await remove('days', d.id);
  for (const i of alive(await db.items.toArray())) await remove('items', i.id);
  return installTemplate();
}

const GUIDES_SEEN_KEY = 'guidesSeen';
/** Exercise ids whose guide has ever been auto-shown in the Player (M1.9 #1) — local only
 * (`meta`), device-specific, never synced. */
export async function seenGuideIds(): Promise<string[]> {
  const row = await db.meta.get(GUIDES_SEEN_KEY);
  return Array.isArray(row?.value) ? (row.value as string[]) : [];
}
export async function markGuideSeen(exerciseId: string): Promise<void> {
  const ids = await seenGuideIds();
  if (ids.includes(exerciseId)) return;
  await db.meta.put({ key: GUIDES_SEEN_KEY, value: [...ids, exerciseId] });
}

/** Cached Open Food Facts lookups by barcode (ROADMAP M2.17 #8) — written directly, not through
 * `save()`, since `barcodeCache` is local-only and never queued for sync. */
export async function cachedProduct(barcode: string): Promise<ScannedProduct | null> {
  const row = await db.barcodeCache.get(barcode);
  return row ? { barcode: row.barcode, name: row.name, per100: row.per100 } : null;
}
export async function cacheProduct(product: ScannedProduct): Promise<void> {
  await db.barcodeCache.put({ ...product, cachedAt: Date.now() });
}

export async function programDays(): Promise<(Day & { items: Item[] })[]> {
  const programId = await ensureProgram();
  const days = alive(await db.days.where('programId').equals(programId).toArray()).sort((a, b) => a.dayNo - b.dayNo);
  const items = alive(await db.items.toArray());
  return days.map((d) => ({ ...d, items: items.filter((i) => i.dayId === d.id).sort((a, b) => a.position - b.position) }));
}
