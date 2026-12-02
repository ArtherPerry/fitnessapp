import { db, save } from './db';
import type { Media } from './db';
import { SYNC_TABLES, type SyncTable } from './types';

export const BACKUP_VERSION = 1;
export type BackupFile = { version: number; exportedAt: string; tables: Record<string, unknown[]> };

function arrayBufferToBase64(buf: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(buf)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
/** `Blob.arrayBuffer()` where available; FileReader otherwise. Needed because a Blob that's been
 * round-tripped through IndexedDB can come back as an object neither API fully agrees is "really"
 * a Blob, depending on the environment (seen under fake-indexeddb + jsdom in tests). */
async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    try { return await blob.arrayBuffer(); } catch { /* fall through to FileReader */ }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

export type EncodedMedia = { id: string; updatedAt: number; blobType: string; blobBase64: string };
export const encodeMediaRow = async (row: Media): Promise<EncodedMedia> =>
  ({ id: row.id, updatedAt: row.updatedAt, blobType: row.blob.type, blobBase64: arrayBufferToBase64(await blobToArrayBuffer(row.blob)) });
export const decodeMediaRow = (row: EncodedMedia): Media =>
  ({ id: row.id, updatedAt: row.updatedAt, blob: new Blob([base64ToArrayBuffer(row.blobBase64)], { type: row.blobType }) });

/** Every Dexie table except `activeWorkout` (device-only, mid-workout state that a backup from
 * another day or device must never resurrect) — ROADMAP M1.10 #1. */
export async function buildBackup(): Promise<BackupFile> {
  const tables: Record<string, unknown[]> = {};
  for (const table of db.tables) {
    if (table.name === 'activeWorkout') continue;
    const rows = await table.toArray();
    tables[table.name] = table.name === 'media' ? await Promise.all((rows as Media[]).map(encodeMediaRow)) : rows;
  }
  return { version: BACKUP_VERSION, exportedAt: new Date().toISOString(), tables };
}

export const isSupportedBackup = (file: unknown): file is BackupFile =>
  typeof file === 'object' && file !== null
  && (file as BackupFile).version === BACKUP_VERSION
  && typeof (file as BackupFile).tables === 'object' && (file as BackupFile).tables !== null;

export const backupRowCount = (file: BackupFile): number =>
  Object.values(file.tables).reduce((a, rows) => a + rows.length, 0);

/** Tables actually restored on import: every synced table, plus `media` (both have `id` +
 * `updatedAt` to merge on). `outbox`/`meta` are exported for a complete snapshot but skipped here
 * — they're this device's own operational state (sync queue, sync cursor, guides-seen), not data
 * to merge in from another device or an earlier export (ROADMAP M1.10 #1). */
const RESTORABLE = new Set<string>([...SYNC_TABLES, 'media']);

export type ImportResult = { table: string; imported: number; skipped: number }[];

/** Merges each restorable table's rows by id — a backup row only overwrites what's already there
 * if its `updatedAt` is newer; nothing already present is ever deleted. */
export async function applyBackup(file: BackupFile): Promise<ImportResult> {
  const result: ImportResult = [];
  for (const [tableName, rows] of Object.entries(file.tables)) {
    if (!RESTORABLE.has(tableName)) continue;
    let imported = 0, skipped = 0;
    for (const raw of rows) {
      const row = tableName === 'media' ? decodeMediaRow(raw as EncodedMedia) : (raw as { id: string; updatedAt: number });
      const local = await db.table(tableName).get(row.id);
      if (local && (local.updatedAt ?? 0) >= row.updatedAt) { skipped++; continue; }
      if (tableName === 'media') await db.media.put(row as Media);
      else await save(tableName as SyncTable, row as never);
      imported++;
    }
    result.push({ table: tableName, imported, skipped });
  }
  return result;
}

const LAST_BACKUP_KEY = 'lastBackupAt';
export async function getLastBackupAt(): Promise<number | null> {
  return ((await db.meta.get(LAST_BACKUP_KEY))?.value as number | undefined) ?? null;
}
export async function markBackedUp(): Promise<void> {
  await db.meta.put({ key: LAST_BACKUP_KEY, value: Date.now() });
}

export const BACKUP_NUDGE_DAYS = 14;
const daysSince = (at: number, now: number) => Math.floor((now - at) / 86400000);

/** A quiet nudge on Settings when sync is off and there's no recent backup to fall back on —
 * never shown if sync is configured, since synced data already survives a lost phone (M1.10 #1). */
export function shouldNudgeBackup(lastBackupAt: number | null, syncOn: boolean, now: number): boolean {
  if (syncOn) return false;
  return lastBackupAt == null || daysSince(lastBackupAt, now) >= BACKUP_NUDGE_DAYS;
}
export const daysSinceBackup = daysSince;
