import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { FirstRepDB, useDatabase, db, ensureProgram, programDays, remove, resetToTemplate, save, alive } from './db';
import { BUILT_IN } from './exercises';
import { TEMPLATE } from '../data/template';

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
