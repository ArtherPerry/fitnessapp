import { db } from './db';
import { SYNC_TABLES, type SyncTable } from './types';
import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Checked from env vars alone, without importing the SDK — sync is optional (CLAUDE.md), so an
 * unconfigured app never pays for `@supabase/supabase-js` in its bundle (ROADMAP M2.8). */
export const syncConfigured = Boolean(url && key);

let clientPromise: Promise<SupabaseClient> | null = null;
/** Lazily imports and creates the Supabase client on first use; null if sync isn't configured. */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!syncConfigured) return Promise.resolve(null);
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(url!, key!));
  return clientPromise;
}

type Remote = { tbl: SyncTable; id: string; data: Record<string, unknown>; updated_at: number; deleted: boolean; server_ts: string };

const CURSOR = 'syncCursor';
const LAST = 'lastSync';

/** Push queued local changes, then pull anything newer from the server. Last write (by updatedAt) wins. */
export async function syncNow(): Promise<{ pushed: number; pulled: number }> {
  const supabase = await getSupabase();
  if (!supabase) return { pushed: 0, pulled: 0 };
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return { pushed: 0, pulled: 0 };

  // Push
  const queue = await db.outbox.orderBy('seq').toArray();
  const latest = new Map<string, { table: SyncTable; rowId: string; seq: number }>();
  for (const q of queue) latest.set(`${q.table}:${q.rowId}`, { table: q.table, rowId: q.rowId, seq: q.seq! });
  const rows: Omit<Remote, 'server_ts'>[] = [];
  for (const { table, rowId } of latest.values()) {
    const row = await db.table(table).get(rowId);
    if (!row) continue;
    rows.push({ tbl: table, id: rowId, data: row, updated_at: row.updatedAt, deleted: Boolean(row.deletedAt) });
  }
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200).map((r) => ({ ...r, user_id: user.id }));
    const { error } = await supabase.from('records').upsert(chunk, { onConflict: 'user_id,tbl,id' });
    if (error) throw error;
  }
  const maxSeq = Math.max(0, ...queue.map((q) => q.seq!));
  if (queue.length) await db.outbox.where('seq').belowOrEqual(maxSeq).delete();

  // Pull
  const cursor = ((await db.meta.get(CURSOR))?.value as string | undefined) ?? '1970-01-01T00:00:00Z';
  let pulled = 0;
  let newest = cursor;
  for (;;) {
    const { data, error } = await supabase
      .from('records').select('tbl,id,data,updated_at,deleted,server_ts')
      .gt('server_ts', newest).order('server_ts', { ascending: true }).limit(500);
    if (error) throw error;
    const batch = (data ?? []) as Remote[];
    for (const r of batch) {
      if (!SYNC_TABLES.includes(r.tbl)) continue;
      const local = await db.table(r.tbl).get(r.id);
      if (!local || (local.updatedAt ?? 0) < r.updated_at) { await db.table(r.tbl).put(r.data); pulled++; }
      newest = r.server_ts;
    }
    if (batch.length < 500) break;
  }
  await db.meta.put({ key: CURSOR, value: newest });
  await db.meta.put({ key: LAST, value: Date.now() });
  return { pushed: rows.length, pulled };
}

export async function lastSync(): Promise<number | null> {
  return ((await db.meta.get(LAST))?.value as number | undefined) ?? null;
}

let timer: number | undefined;
/** Sync on app open, when the phone comes back online, and every 5 minutes while open. */
export function startAutoSync() {
  if (!syncConfigured) return;
  const run = () => { if (navigator.onLine) syncNow().catch((e) => console.warn('sync failed', e)); };
  run();
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
  void getSupabase().then((supabase) => supabase?.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN') run(); }));
  clearInterval(timer);
  timer = window.setInterval(run, 5 * 60 * 1000);
}
