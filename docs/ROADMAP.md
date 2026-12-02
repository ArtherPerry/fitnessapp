# Roadmap

Work top to bottom. Each task: do it, meet the acceptance criteria, pass the Definition of Done in `CLAUDE.md`, tick the box, commit. Keep tasks to one commit each where possible.

Status: v0.1 live (Cloudflare Workers). 55 unit tests.

---

## M1 · The workout works like a real gym session

- [x] **M1.1 Workout engine core** — create `src/lib/workout/` with `types.ts`, `constants.ts`, `blocks.ts` (`buildBlocks`), `reducer.ts` (`workoutReducer`) per WORKOUT_ENGINE §2–3. Pure, no DB.
  - Accept: tests 1–3, 6, 9, 11 from WORKOUT_ENGINE §9 pass.
  - Done: full event set built, not just the required subset — all 11 tests in `lib/workout/*.test.ts` pass (§9's "resume rules by age" part of test 10 is M1.5's job, not the pure reducer; only the JSON round-trip is tested here).
- [x] **M1.2 Schema v2** — Dexie version 2: `items.group`, `setLogs.itemId/round/blockId/skipped`, local `activeWorkout` table; upgrade sets Day 1 groups c1–c4 only where the plan still matches the template (SYSTEM_DESIGN §4). Template `template.ts` gets `group` on Day 1 items.
  - Accept: upgrade test with a v1 database (fake-indexeddb) keeps all rows and adds fields; edited plans are not regrouped.
  - Done: matching per item (not per day), so one edited exercise only costs its own group, not its still-matching siblings'. `Item`/`SetLog` are now structurally compatible with `lib/workout`'s `WorkoutItem`/`TaskRef` shapes, so M1.3 needs no engine changes.
- [x] **M1.3 Player on the engine** — rewrite `Player.tsx` to render from `workoutReducer` via a `useWorkout(dayId)` hook (clock, persistence, sounds, wake lock). Remove ad-hoc state. Circuit UI: "Circuit 2 · round 1 of 3", transition rest "Next station" 15 s.
  - Accept: Day 1 runs A→B→C per round; Day 4 runs straight sets; no rest after warm-up or the last task.
  - Done: verified live in a browser (headless Chrome via CDP, 390×844, en + my) — circuit transitions, round rest vs. transition rest, warm-up has no rest, progress line, and the Summary screen all matched spec with no console errors. "Busy?"/the review screen are still out of scope here (M1.4); reaching `phase: 'review'` currently auto-finishes via a one-line shim in `useWorkout` that M1.4 will remove. Skipped exercises still don't write a `setLogs` row (same as v0.1) — M1.6 revisits that when it builds real edit/delete.
- [x] **M1.4 Busy equipment** — "Busy?" button + sheet: Do it later / Do something else now (picker) / Use another exercise (WORKOUT_ENGINE §4). Review screen before finishing.
  - Accept: tests 4–5, 7 pass; manual run: defer squat at set 2, finish others, squat returns at set 2; review lists skipped work.
  - Note: reducer logic (`BUSY`, `PICK`, `SKIP_EXERCISE`) and tests 4–5, 7 already exist from M1.1. This task is the Busy sheet UI, the "do something else" picker, and the review screen — wiring only.
  - Done: "Do now"/"Do the rest" on the review screen reuse `DELETE_LOG` + `PICK` (already-tested M1.1 primitives) rather than new reducer events — un-skipping a round and requeuing its block is exactly what `DELETE_LOG` already did for M1.6's future edit sheet. New pure selectors `busyCandidates`/`reviewRows`/`tasksLeft` in `lib/workout/selectors.ts`. The standalone "Skip" button is gone — replaced by Busy? per UI_DESIGN; the only ways to leave work undone now are Busy → eventually Review, or Pain. Verified live in a browser (390×844, en + my): defer mid-circuit and it returns at the right set, early "End" tap and natural end-of-queue both reach Review with correct counts, "Do now"/"Do the rest"/"Finish workout" all resolve correctly, no console errors.
- [x] **M1.5 Resume** — persist state to `activeWorkout`; Today shows Resume banner; age rules (WORKOUT_ENGINE §6); idempotent session creation.
  - Accept: test 10 passes; kill the tab mid-rest, reopen → same task, rest continues or skips if expired; StrictMode dev creates one session.
  - Note: the reducer's JSON round-trip (test 10) already passes from M1.1 — `WorkoutState` is plain, serialisable data. This task is the `activeWorkout` persistence, the age-based resume rules, the Today banner, and manual phone checks.
  - Done: `lib/workout/resume.ts` holds `resumeAge` (pure, tested) plus the DB-touching close/sweep helpers. Today's hero becomes a banner card (bordered, primary + outline secondary) when an active workout exists — UI_DESIGN only specs the relabeled primary button, so the card/secondary-action layout is my call; flag if you'd rather it look different. Verified live in a browser: a real hard reload mid-transition-rest resumes at the exact task with the expired rest caught up silently (no beep); backdating `activeWorkout.updatedAt` 10h and 30h via the IndexedDB console exercises the stale banner and the >24h auto-sweep (closes the session `done`, deletes the row, Today advances to the next day) exactly per spec, in English and Burmese.
- [x] **M1.6 Undo and edit** — 10 s Undo toast after each log; "This workout" sheet from the top bar with edit/delete of logs; Go back to previous set.
  - Accept: test 8 passes; editing a weight updates summary records.
  - Note: reducer logic (`UNDO`, `DELETE_LOG`, `GO_BACK`) and test 8 already exist from M1.1. This task is the Undo toast, the "This workout" sheet, and wiring deletes/edits to the real `setLogs` table.
  - Done: the top-bar close icon now opens a menu (This workout / End workout) per UI_DESIGN. New pure `groupLogsByExercise` in `lib/coach.ts` (tested) groups the sheet's log list. `Toaster`/`toast()` gained an optional action (`toastAction`) that keeps a toast up 10 s instead of 2.4 s, used for the Undo toast after every log — covers manual logging, manual timed-done, and the clock's automatic timer completion uniformly, since all three set the same reducer field. Verified live in a browser (en + my): undo restores the exact task, editing a log's weight persists, deleting a log reopens its exercise (the engine correctly re-slots it back into the circuit round), no console errors.
- [x] **M1.7 Timer polish** — 3-2-1 ticks, end tone, re-request wake lock on visibility, weight steppers: 2 kg for dumbbells/kettlebells, 1 kg otherwise.
  - Accept: manual check on iPhone Safari and Android Chrome (installed PWA).
  - Done: new `manualWeightStep` (tested) replaces the log sheet's old muscle-group-based step with the spec's equipment-based one, fixed in both the main log sheet and the M1.6 edit sheet. `device.ts`'s wake lock now survives a system-initiated release (e.g. on hide) by listening for the sentinel's own `release` event — without this, the `visibilitychange` re-request would see a stale non-null lock and never re-acquire; also de-duped concurrent `keepAwake(true)` calls (found via testing: StrictMode's double effect was firing two real `wakeLock.request()` calls, leaking an untracked sentinel). The "ended while hidden → no sound, brief highlight" rule applies to both rest and timed-task completion, not just rest as literally written — a timer finishing in the background is just as jarring to beep for on return. Verified live in a browser: weight stepper steps by 2 for a dumbbell exercise; a simulated system release + visibilitychange re-request round-trip confirms the wake lock logic end-to-end. **Audible ticks/tones, vibration, and real OS-level backgrounding still need your iPhone Safari and Android Chrome check** — none of that is observable from here.
- [ ] **M1.8 First-run gaps** — issues found using the app end to end:
  1. ~~Food plan setup~~ — done. `settings.food = {mode, targets, meals}`, schema v3 upgrade sets `mode: null` for existing users. Onboarding step 4 "Your food plan"; Food tab (empty state or Edit sheet) and Settings' "Food plan" row share one `FoodPlanEditor`/`FoodPlanSheet`. Today hides the water/meal strip when `mode` is null/off. Portion checklist and the Avoid note are gym-only; custom shows targets/water/meals only. New pure `foodPlanActive`/`showPortionChecklist` (tested) gate all of it.
  2. ~~Measurements you can always add~~ — done. Renamed "Check in" to "Add measurements" everywhere. Progress's Measurements section is always rendered (rows show "–" with no data) with a panel + button above it when there are no check-ins yet. New "Past check-ins" list supports edit (prefills the sheet) and soft delete (`remove('checkins', id)`), both via one shared `CheckinSheet` component also used by Settings' new "Body measurements" row. Today shows "Add your starting measurements →" under the hero whenever no check-in exists. New pure `measurementRows` (tested) builds the five-row waist/hips/chest/arm/thigh table from first/last check-ins. Verified live in a browser (en + my): empty state, add, edit (prefill correct), delete back to empty state, Today link appears/disappears, Settings row opens the same sheet — no console errors.
  3. ~~Toasts never cover a sheet or the rest next-up card~~ — done. New pure `queueShowToast`/`queueOpenSheet`/`queueCloseSheet`/`queueDismissToast` (tested) in `components/ui.tsx`: a toast fired while any sheet is open is held and shown once every sheet has closed; opening a sheet hides a toast already showing, closing the last one restores it. `Sheet` calls `sheetOpened`/`sheetClosed` on mount/unmount, so every sheet (and `Confirm`, which wraps one) gets this for free. Player sets a taller `toastClearance` so the Undo toast sits above its bottom action bar and (on the rest screen) the next-up card instead of over them. New `blockKindOf` selector (tested) skips the "Set saved · Undo" toast for warm-up/cool-down logs. Verified live in a browser: warm-up log shows no toast, a real set's toast clears the next-up card, opening the top-bar menu mid-toast hides it and closing the menu restores it.
  4. ~~Player top bar says "Warm-up"/"Cool-down" for those blocks; straight-day counts are "Exercise n of m" over exercises, not blocks~~ — done. `blockPosition`'s warm-up/cool-down variants now carry no numbers (tested); a straight block's `n`/`m` counts only among the day's other straight blocks, the same way a circuit's round count only counts other circuits — previously it counted every block (warm-up, cool-down, each circuit as one), misnumbering a mixed day. New `blockKindOf`-adjacent test covers a synthetic warmup+straight+circuit+straight+cooldown day end to end. Verified live in a browser: the warm-up screen now says "Warm-up", and skipping through day 1's circuits renders correctly with no console errors.
  5. The first weighted set requires an actual weight before the rating buttons enable — no silent `weightKg: 0`.
  6. Preview and Plan show circuits as a grouped "Circuit 1 · 3 rounds" header with indented exercises (UI_DESIGN §4), not a flat list.
  7. Preview: one "{n} exercises are new" line instead of repeating "New to you" on every row.

## M2 · Feels like a finished app

- [ ] **M2.1 Loading and empty states** — skeletons for every screen (UI_DESIGN §5) instead of `return null`; empty states for Progress, History, Learn search.
- [ ] **M2.2 Today after training** — done panel with summary link and next workout date; Resume banner (from M1.5) styled per UI_DESIGN §4.
- [ ] **M2.3 Motion and press feedback** — route transitions, button pressed states, set-bar fill, reduced-motion support (UI_DESIGN §6).
- [ ] **M2.4 Streaks and badges** — weekly streak (weeks with ≥ 3 workouts), badges: first workout, first full week, 10 workouts, first weight increase, first check-in. Shown on Summary and Progress. Pure functions + tests.
- [ ] **M2.5 Strength history** — per-exercise history on the Guide ("Your sets": last 5 sessions, best set, small line chart) and a "Strength" section on Progress.
- [ ] **M2.6 Missing pictures** — support `scripts/own-images/`; add photos for the 10 missing exercises (CONTENT §2) when available. Until then, nicer placeholder with the exercise's main muscles.
- [ ] **M2.7 Update prompt and storage** — "New version ready · Reload" toast via `virtual:pwa-register` `onNeedRefresh`; call `navigator.storage.persist()` after onboarding.
- [ ] **M2.8 Bundle** — lazy-load Supabase only when configured; first-load JS ≤ 150 KB gzip.
- [ ] **M2.9 E2E tests** — Playwright: onboarding → Day 1 circuit with one busy/later → summary → progress, en and my, 390×844.

## M3 · More of what you need

- [ ] **M3.1 Profile and schedule** — name, training weekdays, usual time, program start date (settings v2). Today shows rest days; program week from the start date, not session count.
- [ ] **M3.2 Sync on** — set up Supabase (README), sign-in flow polish, "Last synced" on Settings, "Erase cloud data".
- [ ] **M3.3 Reminders** — Web Push: VAPID keys, `push_subscriptions` table, Supabase Edge Function on cron for workout time, water (every 2 h, 8:00–20:00), meals, weekly check-in. Settings toggles. Requires installed PWA.
- [ ] **M3.4 Burmese guides** — `scripts/guides_my.json` for the 45 template exercises; Guide shows Burmese steps when lang = my (CONTENT §5).
- [ ] **M3.5 Food history** — weekly view of water and protein ticks; streak of days hitting water.
- [ ] **M3.6 Progress photos** — front/side/back photos with check-ins, stored locally; compare two dates side by side.
- [ ] **M3.7 Program renewal** — at week 10: prompt to book a new assessment; copy the plan into a new program.

## Open questions (ask the trainer)
1. Day 1: are the 1-2-3 groups circuits done for 3 rounds? Rest between rounds?
2. Day 3: are the 30-second moves a circuit?
3. Name mappings in CONTENT §3 (bend and lift, knee up, etc.) — correct?
4. Transition time between circuit stations: 15 s OK?
