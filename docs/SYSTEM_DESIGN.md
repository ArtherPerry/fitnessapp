# System design

FirstRep is a static, offline-first PWA. The phone's IndexedDB is the source of truth; Supabase is an optional backup and the bridge between devices. There is no application server.

## 1. Architecture

```mermaid
flowchart LR
  subgraph Phone["Phone · installed PWA"]
    UI["React screens"] --> Hooks["hooks.ts · useLiveQuery"]
    UI --> Engine["lib/workout · pure reducer"]
    Engine --> UseW["useWorkout hook · clock, sounds, wake lock"]
    Hooks --> Dexie[("Dexie / IndexedDB")]
    UseW --> Dexie
    Dexie --> Outbox["outbox"]
    Outbox --> Sync["lib/sync.ts"]
    SW["Service worker · Workbox precache"]
  end
  Sync <-->|HTTPS, JWT| SB[("Supabase · Auth + Postgres records + RLS")]
  CF["Cloudflare Workers static assets"] -->|app, fonts, pictures| SW
  GH["GitHub Actions keep-alive"] -->|rpc/ping twice a week| SB
```

| Layer | Responsibility | Must not |
| --- | --- | --- |
| Screens (`src/screens`) | Render, collect input, dispatch | Contain rules or write DB directly |
| Pure logic (`lib/coach.ts`, `lib/workout/*`) | Schedule, suggestions, workout state machine | Touch DB, DOM, time (take `now` as an argument) |
| Data (`lib/db.ts`) | Schema, `save/remove`, template install, queries | Know about UI |
| Effects (`lib/device.ts`, `useWorkout`) | Sound, vibration, wake lock, timers, persistence of active workout | Hold business rules |
| Sync (`lib/sync.ts`) | Push outbox, pull changes | Run when not configured or signed out |

## 2. Runtime and hosting
- **Build:** `vite build` → `dist/` with hashed assets, `sw.js`, `manifest.webmanifest`, `version.json`. `base: './'`, HashRouter.
- **Host:** Cloudflare Workers static assets (`wrangler.jsonc`, `assets.directory = ./dist`). Push to `main` → Workers Builds → `npm run build` → `npx wrangler deploy`; `npm run deploy` does the same from a local checkout.
- **Offline:** Workbox precaches the app shell, fonts, icons and the ~140 exercise pictures the gym template and the 7 routines use; every other `ex/*` picture is a runtime `CacheFirst` cache (`ex-images`, max 600 entries) filled in as it's actually viewed (ROADMAP M2.15 #2).
- **Fonts:** bundled via @fontsource (Archivo, Archivo Narrow, Noto Sans Myanmar). No third-party requests at runtime except Supabase.

### Updates (ROADMAP M2.16)
`registerType: 'prompt'` — a new service worker installs in the background but stays in `waiting`; it only activates once the user taps Reload. The alternative, `autoUpdate`, can swap the SW (and the data it serves offline) out from under a workout in progress with no warning, which is exactly the failure mode this exists to prevent.

1. **Noticing:** `lib/updates.ts` registers the SW once per page load and calls `reg.update()` right away, every 30 min, and whenever the tab regains focus while online — this is what makes both an already-open browser tab and the installed app notice a deploy without the user doing anything.
2. **Telling the user:** once a new worker is installed and waiting, `App.tsx`'s `UpdatePrompt` shows a persistent banner ("New version ready" / Reload / Later) — never a toast, since this shouldn't auto-dismiss. It's held while on the Player route (leaving mid-workout would lose the in-progress session) and reappears once that's left behind; "Later" hides it for the rest of this app session only.
3. **Reload:** posts `SKIP_WAITING` to the waiting worker (`clientsClaim` then lets it take every open tab immediately) and reloads the page. The in-progress workout survives because it's already in Dexie continuously, independent of this — Reload doesn't need to do anything extra to "save" it.
4. **Verifying what's live:** Settings → About shows `__APP_VERSION__` (`package.json`) and `__COMMIT__` (`git rev-parse --short HEAD`, falls back to `'dev'`), plus a "Check for updates" button that calls `reg.update()` on demand. `dist/version.json` (`{ version, commit, builtAt }`) is written at build time, never precached, and served `Cache-Control: no-cache` (`public/_headers`) — opening `/version.json` always shows what's actually deployed, independent of both the service worker and whatever a stale tab's JS thinks `__COMMIT__` is.

One-time note: the very first time this ships, users already running the old `autoUpdate` build will still see that build's old update *toast* (not this banner) once — their currently-loaded JS predates this change, and vite-plugin-pwa's client-side detection behaves the same regardless of `registerType`. Reloading that one time is what gets them onto the `prompt`-based build and the new banner for every deploy after.

## 3. Local data (Dexie)

Database name `firstrep`. Current schema = version 6 (ROADMAP M2.17 #8).

| Table | Synced | Key / indexes | Holds |
| --- | --- | --- | --- |
| `programs` | yes | `id, updatedAt` | name, weeks, startDate |
| `days` | yes | `id, programId, dayNo` | dayNo, name {en,my}, rest (s) |
| `items` | yes | `id, dayId, position` | exerciseId, sets, reps[] or seconds, `group: string \| null` (circuit block) |
| `sessions` | yes | `id, dayId, startedAt, status` | startedAt, endedAt, status active/done/abandoned |
| `setLogs` | yes | `id, sessionId, exerciseId, itemId, at` | setNo, reps, seconds, weightKg, rating, swappedFrom, pain, `itemId`/`round`/`blockId` (task mapping), `skipped: boolean` |
| `checkins` | yes | `id, date` | weightKg, waist, hips, chest, arm, thigh (inches) |
| `daily` | yes | `id` (= YYYY-MM-DD) | water glasses |
| `foodLogs` | yes | `id, date, meal, updatedAt` | one logged meal item: kind (plate/food/barcode/quick), label, qty, kcal/protein/carbs/fat, `foodId?` (ROADMAP M2.17 #1; kind was `hand` before M2.18 #3) |
| `customExercises` | yes | `id` | user-made exercises (same shape as built-ins) |
| `settings` | yes | `id` (= `me`) | lang, unit, sound, onboarded, readiness, targets |
| `outbox` | local | `++seq, table, rowId` | rows waiting to sync |
| `meta` | local | `key` | sync cursor, last sync time |
| `media` | local | `id` (= exerciseId) | user's own photo blob |
| `activeWorkout` | local | `id` (single row `'current'`) | serialised `WorkoutState`, for resume after the app closes (ROADMAP M1.5) |
| `barcodeCache` | local | `barcode, cachedAt` | cached Open Food Facts lookup (name, per-100g macros) keyed by barcode — just a cache of a public database, never synced or backed up (ROADMAP M2.17 #8) |

Every synced row: `id` (client UUID), `updatedAt` (ms), optional `deletedAt`. Write with `save()` / `remove()` only. `activeWorkout` is local (device-specific) and written directly, like `outbox`/`meta`/`media`.

Built-in exercises are **not** in the DB: they are bundled (`src/data/exercises.json`) and merged with `customExercises` at read time (`allExercises()`).

The v1 → v2 upgrade (`db.ts`) set `items.group` for Day 1 only, and only on items whose `exerciseId` still matches the template at that position — checked per item, so one edited exercise doesn't cost its untouched siblings their group (c1–c4, WORKOUT_ENGINE §2.1). It also backfilled `setLogs.itemId = null, round = setNo - 1, blockId = null, skipped = false` on existing rows.

## 4. Planned schema changes (version 3+)

| Change | Why |
| --- | --- |
| `settings.profile: { name, trainingDays: number[], reminderTime, programStart }` | Profile, schedule, reminders (M3) |

Template upgrades must not overwrite a user's edited plan: only set `group` on Day 1 items whose `exerciseId` and `position` still match the template.

## 5. Sync protocol
Server: one table `public.records(user_id, tbl, id, data jsonb, updated_at bigint, deleted bool, server_ts timestamptz)` with RLS `user_id = auth.uid()` and a trigger that sets `server_ts = clock_timestamp()` on every write (`supabase/migrations/001_records.sql`).

1. **Push:** read `outbox` in order, keep the latest entry per `(table,rowId)`, upsert current rows in chunks of 200 (`onConflict: user_id,tbl,id`). Delete outbox entries up to the max seq pushed.
2. **Pull:** select rows with `server_ts > cursor` ordered by `server_ts`, 500 per page. For each, write locally if no local row or `local.updatedAt < remote.updated_at` (last writer wins). Save the newest `server_ts` as cursor.
3. **When:** on app open, on `online`, on becoming visible, after sign-in, every 5 min while open, and on "Sync now".
4. **Auth:** email magic link (`signInWithOtp`). Redirect URL must be listed in Supabase Auth settings.

Known limits (acceptable for one user): clock skew between devices can mis-order edits made within seconds; no field-level merge; `daily` rows edited on two phones the same day keep the newest whole row.

Not synced: `activeWorkout` (device-specific), `media` (photos; large) — M3 may move photos to Supabase Storage.

## 6. Security and privacy
- Body measurements and photos are personal. Only the owner can read their rows (RLS). The anon key in the client is safe by design; never ship the service-role key.
- No analytics, no third-party scripts or fonts.
- Export (JSON) and delete-all live in Settings. Deleting the account's server data: delete rows in `records` for the user (add an "Erase cloud data" button in M3).

## 7. Platform constraints
| Need | Approach | Limits |
| --- | --- | --- |
| Screen on during workout | Wake Lock API, re-request on visibility | iOS 16.4+; released when app is hidden |
| Rest alert | Sound via Web Audio (unlocked by a tap), vibration | No vibration on iOS; no sound while locked |
| Lock-screen alerts / reminders | Web Push from a Supabase Edge Function on a cron | Needs the PWA installed (iOS 16.4+), notification permission, VAPID keys. Planned M3. |
| Camera for own photos | `<input type=file accept=image/* capture>` | Stored as Blob in IndexedDB |
| Storage eviction | Call `navigator.storage.persist()` after onboarding | Safari may still evict if unused for weeks → sync is the real backup |

## 8. Performance budget
- First load JS ≤ 250 KB gzip (now ~190 KB). Lazy-load `@supabase/supabase-js` only when sync is configured (M2 task).
- Exercise pictures are 10–35 KB webp; lists use `loading="lazy"`.
- Screens must render from IndexedDB in < 100 ms on a mid-range phone; show skeletons instead of `null` while loading.

## 9. Testing
| Level | Tool | Scope |
| --- | --- | --- |
| Unit | Vitest | `lib/coach.ts`, `lib/workout/*`, `lib/db.ts` with `fake-indexeddb` |
| Component | Vitest + Testing Library (installed, unused) | Player phases, Plan editor |
| End-to-end | Playwright (`e2e/*.spec.ts`) | Onboarding → full workout with busy/later → summary → progress; Food v2 flows; routines; update flow — at 390×844, en and my where relevant |

**Type-checking is split across two tsconfigs** (not one) — `tsconfig.json` is the real app project (`src`, excluding `*.test.ts`/`test-setup.ts`), with exactly the `types` the shipped app actually uses (`vite/client`, `vite-plugin-pwa/client` — no `node`). `tsconfig.test.json` extends it, adds `"types": ["node"]` (a real `@types/node` devDependency, not a transitively-hoisted one), and covers only the test files, which are free to use `node:fs`/`process` for things like reading `docs/FOODS_REVIEW.md` in a test. `npm run typecheck`/`npm run build` run both (`tsc -p tsconfig.json && tsc -p tsconfig.test.json`); neither config weakens the other. `.github/workflows/ci.yml` runs `typecheck` → `test` → `build` on every push/PR with a clean `npm ci`, so a local-only, transitively-resolved type ever silently passing here but failing on a real clean install (Cloudflare Workers Builds, GitHub Actions) gets caught before it reaches `main`.

## 10. Decisions (ADR log)
| # | Decision | Reason |
| --- | --- | --- |
| 1 | PWA, not native | One codebase, free hosting, installable on iOS/Android |
| 2 | IndexedDB as source of truth | Gym has weak signal; never block on network |
| 3 | One `records` JSON table on Supabase | One user; avoids migrations per field; RLS simple |
| 4 | HashRouter + relative base | Works on any static host and in sandboxes without rewrites |
| 5 | Built-in exercises bundled, not in DB | Ships with the app, no seeding/migration of content |
| 6 | Pure reducer for workouts | Testable, resumable (state is serialisable) |
| 7 | No UI framework | Small bundle, full control of the look (UI_DESIGN.md) |
| 8 | Separate `tsconfig.test.json` for `*.test.ts`, real `@types/node` devDependency, CI workflow | `foods.test.ts`'s `node:fs`/`process` typechecked locally only via an undeclared, transitively-hoisted `@types/node` — passed here, failed on a clean install elsewhere. Splitting the config keeps the app project `node`-free (nothing it ships should use Node APIs) while giving tests their own explicit types; CI (`npm ci` + typecheck/test/build) catches this class of "works on my machine" drift before `main` |
