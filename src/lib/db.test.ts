import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { FirstRepDB, useDatabase, db, cacheProduct, cachedProduct, ensureProgram, markGuideSeen, programDays, remove, resetToTemplate, save, seenGuideIds, alive } from './db';
import { BUILT_IN } from './exercises';
import { TEMPLATE } from '../data/template';
import type { FoodLog } from './types';

/** The v1 schema, frozen, so the upgrade test seeds data the way v0.1 actually wrote it. */
function openV1(name: string) {
  const v1 = new Dexie(name);
  v1.version(1).stores({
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
  return v1;
}

/** The v2 schema, frozen, for the v3 (food plan) upgrade test. */
function openV2(name: string) {
  const v2 = new Dexie(name);
  v2.version(1).stores({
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
  v2.version(2).stores({
    setLogs: 'id, sessionId, exerciseId, itemId, at, updatedAt',
    activeWorkout: 'id',
  });
  return v2;
}

/** The v4 schema, frozen, for the v5 (foodLogs) upgrade test — v3/v4 only ran `.upgrade()`
 * transforms, no store changes, so this is v2's stores plus two empty version bumps. */
function openV4(name: string) {
  const v4 = openV2(name);
  v4.version(3).stores({});
  v4.version(4).stores({});
  return v4;
}

/** The v5 schema, frozen, for the v6 (barcodeCache) upgrade test. */
function openV5(name: string) {
  const v5 = openV4(name);
  v5.version(5).stores({ foodLogs: 'id, date, meal, updatedAt' });
  return v5;
}

beforeEach(async () => { useDatabase(new FirstRepDB('test-' + Math.random())); });

describe('database', () => {
  it('installs the gym template once, even when asked in parallel', async () => {
    await Promise.all([ensureProgram(), ensureProgram(), ensureProgram()]);
    expect(alive(await db.programs.toArray())).toHaveLength(1);
    const days = await programDays();
    expect(days.map((d) => d.items.length)).toEqual(TEMPLATE.days.map((d) => d.items.length));
  });
  it('every template exercise exists in the library', () => {
    const ids = new Set(BUILT_IN.map((e) => e.id));
    for (const d of TEMPLATE.days) for (const it of d.items) expect(ids.has(it.ex), it.ex).toBe(true);
  });
  it('queues every write for sync and soft-deletes', async () => {
    const row = await save('checkins', { id: 'c1', date: '2026-11-30', weightKg: 96.7, waist: 45.5, hips: null, chest: null, arm: null, thigh: null } as unknown as { id: string });
    expect(row.updatedAt).toBeGreaterThan(0);
    await remove('checkins', 'c1');
    expect((await db.checkins.get('c1'))?.deletedAt).toBeTruthy();
    expect(await db.outbox.count()).toBe(2);
  });
  it('reset keeps history and installs a fresh plan', async () => {
    await ensureProgram();
    await save('sessions', { id: 's', dayId: 'x', startedAt: 1, endedAt: 2, status: 'done' } as never);
    await resetToTemplate();
    expect(alive(await db.programs.toArray())).toHaveLength(1);
    expect(await db.sessions.count()).toBe(1);
  });
});

describe('guide-seen tracking (M1.9 #1)', () => {
  it('starts empty, then remembers an exercise once marked', async () => {
    expect(await seenGuideIds()).toEqual([]);
    await markGuideSeen('bend-and-lift');
    expect(await seenGuideIds()).toEqual(['bend-and-lift']);
  });
  it('never duplicates the same exercise, but keeps multiple different ones', async () => {
    await markGuideSeen('bend-and-lift');
    await markGuideSeen('bend-and-lift');
    await markGuideSeen('lunges');
    expect(await seenGuideIds()).toEqual(['bend-and-lift', 'lunges']);
  });
});

describe('schema v2 upgrade', () => {
  const day1Template = TEMPLATE.days[0].items; // [dynamic-stretch, bend-and-lift(c1), dumbbell-swing(c1), lunges(c1), squat-press(c2), ...]

  it('keeps every row and adds the new fields', async () => {
    const name = 'test-' + Math.random();
    const v1 = openV1(name);
    await v1.open();
    await v1.table('days').put({ id: 'd1', programId: 'p1', dayNo: 1, name: { en: 'Circuit', my: 'x' }, rest: 30, updatedAt: 1 });
    await v1.table('items').put({ id: 'i0', dayId: 'd1', position: 0, exerciseId: day1Template[0].ex, sets: 1, reps: null, seconds: 300, updatedAt: 1 });
    await v1.table('setLogs').put({ id: 'l1', sessionId: 's1', exerciseId: 'db-squat', setNo: 2, reps: 10, seconds: null, weightKg: 20, rating: 'right', swappedFrom: null, pain: null, at: 1, updatedAt: 1 });
    v1.close();

    const v2 = new FirstRepDB(name);
    await v2.open();
    const item = await v2.items.get('i0');
    expect(item).toMatchObject({ id: 'i0', exerciseId: day1Template[0].ex, group: null }); // warm-up: no group
    const log = await v2.setLogs.get('l1');
    expect(log).toMatchObject({ id: 'l1', reps: 10, weightKg: 20, itemId: null, round: 1, blockId: null, skipped: false });
    v2.close();
  });

  it('groups Day 1 items that still match the template, and leaves an edited item ungrouped without affecting its siblings', async () => {
    const name = 'test-' + Math.random();
    const v1 = openV1(name);
    await v1.open();
    await v1.table('days').put({ id: 'd1', programId: 'p1', dayNo: 1, name: { en: 'Circuit', my: 'x' }, rest: 30, updatedAt: 1 });
    await v1.table('days').put({ id: 'd2', programId: 'p1', dayNo: 2, name: { en: 'Upper', my: 'x' }, rest: 60, updatedAt: 1 });
    // position 1 and 3 still match the template (both in circuit c1); position 2 was edited to a different exercise.
    await v1.table('items').put({ id: 'i1', dayId: 'd1', position: 1, exerciseId: day1Template[1].ex, sets: 3, reps: [20, 16, 12], updatedAt: 1 });
    await v1.table('items').put({ id: 'i2', dayId: 'd1', position: 2, exerciseId: 'some-other-exercise', sets: 3, reps: [20, 16, 12], updatedAt: 1 });
    await v1.table('items').put({ id: 'i3', dayId: 'd1', position: 3, exerciseId: day1Template[3].ex, sets: 3, reps: [20, 16, 12], updatedAt: 1 });
    // an item on a non-Day-1 day never gets a group, even if the exerciseId happens to match.
    await v1.table('items').put({ id: 'i4', dayId: 'd2', position: 1, exerciseId: day1Template[1].ex, sets: 3, reps: [15, 15, 15], updatedAt: 1 });
    v1.close();

    const v2 = new FirstRepDB(name);
    await v2.open();
    expect((await v2.items.get('i1'))?.group).toBe(day1Template[1].group);
    expect((await v2.items.get('i2'))?.group).toBeNull(); // edited — not regrouped
    expect((await v2.items.get('i3'))?.group).toBe(day1Template[3].group); // sibling unaffected
    expect((await v2.items.get('i4'))?.group).toBeNull(); // not Day 1
    v2.close();
  });
});

describe('schema v4 upgrade (profile + neck)', () => {
  it('defaults birthYear/sex/activity on existing settings, and neck on existing checkins', async () => {
    const name = 'test-' + Math.random();
    const old = openV2(name);
    await old.open();
    await old.table('settings').put({ id: 'me', lang: 'en', unit: 'lb', sound: true, onboarded: true, readiness: [], heightCm: null, targets: { kcal: 1500, protein: 124, carbs: 107, fat: 64, waterGlasses: 16 }, updatedAt: 1 });
    await old.table('checkins').put({ id: 'c1', date: '2026-01-01', weightKg: 70, waist: 30, hips: null, chest: null, arm: null, thigh: null, updatedAt: 1 });
    old.close();

    const v4 = new FirstRepDB(name);
    await v4.open();
    const settings = await v4.settings.get('me');
    expect(settings).toMatchObject({ birthYear: null, sex: null, activity: 'light' });
    const checkin = await v4.checkins.get('c1');
    expect(checkin).toMatchObject({ neck: null });
    v4.close();
  });
});

describe('schema v5 upgrade (foodLogs, ROADMAP M2.17 #1)', () => {
  it('keeps an existing daily row (old portion ticks and all) and accepts a new foodLogs row', async () => {
    const name = 'test-' + Math.random();
    const old = openV4(name);
    await old.open();
    await old.table('daily').put({ id: '2026-01-01', water: 4, portions: [0, 2, 5], updatedAt: 1 });
    old.close();

    const v5 = new FirstRepDB(name);
    await v5.open();
    useDatabase(v5);
    const daily = await v5.daily.get('2026-01-01');
    expect(daily).toMatchObject({ water: 4 });
    const logged = await save('foodLogs', {
      id: 'f1', date: '2026-01-01', meal: 'breakfast', kind: 'hand', label: 'Palm of protein', qty: 1,
      kcal: 130, protein: 24, carbs: 0, fat: 0, foodId: null,
    } as unknown as FoodLog);
    expect(logged.kcal).toBe(130);
    expect(await v5.foodLogs.get('f1')).toMatchObject({ meal: 'breakfast', kind: 'hand' });
    v5.close();
  });
});

describe('schema v6 upgrade (barcodeCache, ROADMAP M2.17 #8)', () => {
  it('keeps an existing foodLogs row and accepts a new barcodeCache entry', async () => {
    const name = 'test-' + Math.random();
    const old = openV5(name);
    await old.open();
    await old.table('foodLogs').put({
      id: 'f1', date: '2026-01-01', meal: 'breakfast', kind: 'hand', label: 'Palm of protein', qty: 1,
      kcal: 130, protein: 24, carbs: 0, fat: 0, foodId: null, updatedAt: 1,
    });
    old.close();

    const v6 = new FirstRepDB(name);
    await v6.open();
    useDatabase(v6);
    expect(await v6.foodLogs.get('f1')).toMatchObject({ meal: 'breakfast' });
    await cacheProduct({ barcode: '123', name: 'Peanut butter', per100: { kcal: 588, protein: 25, carbs: 20, fat: 50 } });
    expect(await cachedProduct('123')).toEqual({ barcode: '123', name: 'Peanut butter', per100: { kcal: 588, protein: 25, carbs: 20, fat: 50 } });
    expect(await cachedProduct('999')).toBeNull();
    v6.close();
  });
});

describe('schema v3 upgrade (food plan)', () => {
  it('moves the old flat targets into settings.food, defaulted to mode null so nothing shows uninvited', async () => {
    const name = 'test-' + Math.random();
    const old = openV2(name);
    await old.open();
    await old.table('settings').put({ id: 'me', lang: 'en', unit: 'lb', sound: true, onboarded: true, readiness: [], heightCm: null, targets: { kcal: 1500, protein: 124, carbs: 107, fat: 64, waterGlasses: 16 }, updatedAt: 1 });
    old.close();

    const v3 = new FirstRepDB(name);
    await v3.open();
    const settings = await v3.settings.get('me');
    expect(settings?.food.mode).toBeNull();
    expect(settings?.food.targets).toEqual({ kcal: 1500, protein: 124, carbs: 107, fat: 64, waterGlasses: 16 });
    expect(settings?.food.meals.length).toBeGreaterThan(0);
    expect((settings as unknown as { targets?: unknown }).targets).toBeUndefined();
    v3.close();
  });
});
