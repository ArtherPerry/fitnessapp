import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { FirstRepDB, useDatabase, db } from './db';
import {
  applyBackup, backupRowCount, BACKUP_NUDGE_DAYS, buildBackup, decodeMediaRow, encodeMediaRow, getLastBackupAt, isSupportedBackup, markBackedUp, shouldNudgeBackup,
} from './backup';
import type { Checkin } from './types';

beforeEach(async () => { useDatabase(new FirstRepDB('backup-test-' + Math.random())); });

const checkin = (id: string, date: string, updatedAt: number): Checkin =>
  ({ id, updatedAt, date, weightKg: 80, waist: null, hips: null, chest: null, arm: null, thigh: null, neck: null });
// Writes with an exact updatedAt, unlike save() (which always stamps Date.now()) — needed to test
// the merge order deterministically.
const putCheckin = (c: Checkin) => db.checkins.put(c);

describe('isSupportedBackup', () => {
  it('accepts the current version with a tables object', () => {
    expect(isSupportedBackup({ version: 1, exportedAt: '2026-01-01', tables: {} })).toBe(true);
  });
  it('rejects a missing, wrong, or future version', () => {
    expect(isSupportedBackup({ exportedAt: '2026-01-01', tables: {} })).toBe(false);
    expect(isSupportedBackup({ version: 2, exportedAt: '2026-01-01', tables: {} })).toBe(false);
  });
  it('rejects anything that is not a backup object', () => {
    expect(isSupportedBackup(null)).toBe(false);
    expect(isSupportedBackup('nope')).toBe(false);
    expect(isSupportedBackup({ version: 1 })).toBe(false);
  });
});

describe('backupRowCount', () => {
  it('sums rows across every table in the file', () => {
    expect(backupRowCount({ version: 1, exportedAt: '', tables: { checkins: [1, 2], sessions: [1] } })).toBe(3);
  });
});

describe('buildBackup + applyBackup round trip', () => {
  it('exports every table except activeWorkout', async () => {
    await putCheckin(checkin('c1', '2026-12-01', 1000));
    await db.activeWorkout.put({ id: 'current' } as never);
    const file = await buildBackup();
    expect(file.version).toBe(1);
    expect(file.tables.checkins).toHaveLength(1);
    expect(file.tables.activeWorkout).toBeUndefined();
  });

  it('restores a row missing locally', async () => {
    await putCheckin(checkin('c1', '2026-12-01', 1000));
    const file = await buildBackup();
    await useDatabase(new FirstRepDB('backup-test-' + Math.random()));
    expect(await db.checkins.get('c1')).toBeUndefined();
    const result = await applyBackup(file);
    expect(await db.checkins.get('c1')).toMatchObject({ id: 'c1', date: '2026-12-01' });
    expect(result.find((r) => r.table === 'checkins')).toMatchObject({ imported: 1, skipped: 0 });
  });

  it('a newer local row wins over an older backup row with the same id', async () => {
    await putCheckin(checkin('c1', '2026-11-01', 1000));
    const file = await buildBackup();
    await putCheckin(checkin('c1', '2026-12-15', 2000));
    const result = await applyBackup(file);
    expect((await db.checkins.get('c1'))!.date).toBe('2026-12-15'); // local, newer, kept
    expect(result.find((r) => r.table === 'checkins')).toMatchObject({ imported: 0, skipped: 1 });
  });

  it('an older local row is overwritten by a newer backup row with the same id', async () => {
    await putCheckin(checkin('c1', '2026-11-01', 1000));
    await putCheckin(checkin('c1', '2026-12-15', 5000));
    const file = await buildBackup();
    await putCheckin(checkin('c1', '2026-11-20', 1500)); // "rolled back" locally, older
    const result = await applyBackup(file);
    expect((await db.checkins.get('c1'))!.date).toBe('2026-12-15'); // backup, newer, restored
    expect(result.find((r) => r.table === 'checkins')).toMatchObject({ imported: 1 });
  });

  // A real IndexedDB stores and returns actual Blobs; fake-indexeddb under jsdom (this test's
  // environment) can't structured-clone one at all, so the encode/decode step itself is tested
  // directly here instead of through a stored-and-refetched row. Verified against a real browser
  // separately (M1.10 #1).
  it('encodes and decodes a media blob to/from base64 without loss', async () => {
    const blob = new Blob(['hello'], { type: 'text/plain' });
    const encoded = await encodeMediaRow({ id: 'm1', blob, updatedAt: 1000 });
    expect(encoded).toMatchObject({ id: 'm1', updatedAt: 1000, blobType: 'text/plain' });
    expect(atob(encoded.blobBase64)).toBe('hello'); // the base64 itself carries the exact bytes
    const decoded = decodeMediaRow(encoded);
    expect(decoded).toMatchObject({ id: 'm1', updatedAt: 1000 });
    expect(decoded.blob.type).toBe('text/plain');
  });

  it('does not restore outbox or meta — device-local operational state, not shared data', async () => {
    await db.meta.put({ key: 'syncCursor', value: 'abc' });
    const file = await buildBackup();
    expect(file.tables.meta).toHaveLength(1);
    await useDatabase(new FirstRepDB('backup-test-' + Math.random()));
    await applyBackup(file);
    expect(await db.meta.get('syncCursor')).toBeUndefined();
  });
});

describe('backup nudge', () => {
  const DAY = 86400000;
  it('never nudges while sync is on', () => {
    expect(shouldNudgeBackup(null, true, Date.now())).toBe(false);
  });
  it('nudges when there has never been a backup', () => {
    expect(shouldNudgeBackup(null, false, Date.now())).toBe(true);
  });
  it(`does not nudge within ${BACKUP_NUDGE_DAYS} days of the last backup`, () => {
    const now = Date.now();
    expect(shouldNudgeBackup(now - 5 * DAY, false, now)).toBe(false);
  });
  it(`nudges once ${BACKUP_NUDGE_DAYS}+ days have passed`, () => {
    const now = Date.now();
    expect(shouldNudgeBackup(now - BACKUP_NUDGE_DAYS * DAY, false, now)).toBe(true);
    expect(shouldNudgeBackup(now - 20 * DAY, false, now)).toBe(true);
  });
  it('records and reads back the last backup time', async () => {
    expect(await getLastBackupAt()).toBeNull();
    await markBackedUp();
    expect(await getLastBackupAt()).toBeGreaterThan(0);
  });
});
