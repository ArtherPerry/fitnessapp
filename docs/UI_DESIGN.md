# UI design

Visual reference: the **v2 · light, image-led** page of the design canvas (https://claude.ai/artifact/RKfiQiigTf67GQd1LEuThN). Where the canvas and this doc disagree, this doc wins.

## 1. Principles
1. **One thing at a time.** Each screen has one job and one black primary button.
2. **Show, don't name.** Every exercise appears with its picture. A name alone is never enough for a beginner.
3. **Plain, kind words.** "Saved for next time", never "missed" or "failed". Short sentences. No jargon without a guide link.
4. **Glanceable mid-set.** Big numbers, high contrast, controls in the bottom half, usable one-handed with sweaty fingers.
5. **Looks made, not generated.** Light ground, one accent, real pictures, lists and dividers. Avoid the AI tells in §9.

## 2. Tokens (`src/styles.css`)
| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#111` | text, primary buttons, active states |
| `--ink2` | `#5c5c5c` | secondary text (contrast 6.6:1 on white) |
| `--ink3` | `#6b6b6b` | inactive tabs, placeholders |
| `--line` | `#e7e7e7` | dividers, borders |
| `--line2` | `#f0f0f0` | row separators |
| `--soft` | `#f3f3f3` | quiet fills (search, notes, placeholders) |
| `--media` | `#d9f3fc` | behind every exercise picture (matches the illustrations) |
| `--accent` | `#f2541b` | progress, timers, active tab mark. Graphics only (3.3:1) |
| `--accent-ink` | `#b83a0e` | accent text: NEW, Pain, Stop if (5.6:1) |
| `--good` | `#1d6b46` | weight going the right way |
| `--bg` | `#fff` | screens |

Don't add colours. Need emphasis? Use weight, size or `--ink` first, accent second.

### Type
| Role | Font | Size / weight |
| --- | --- | --- |
| Screen title (`.h1`) | Archivo | 36/800, −0.02em; Burmese 28/600, line-height 1.55 |
| Section title (`.h2`) | Archivo | 18–20/700 |
| Body | Archivo | 16/400, line-height 1.45 (Burmese 1.7) |
| Small / meta | Archivo | 14 and 12, `--ink2` |
| Numbers (reps, kg, timers, stats) | Archivo Narrow | 700; 150 (rest timer), 96 (timed set), 60 (reps/kg), 30–44 (stats), 18 (list values) |
| Burmese | Noto Sans Myanmar | follows Archivo sizes; never below 13 px |

Sentence case everywhere. No all-caps labels except the tiny NEW tag.

### Space, shape, elevation
- 4-pt grid; screen side padding 20; section gap 16–24; list row padding 7–10 vertical.
- Radius: buttons and inputs 10, thumbnails 8, sheets 16 (top corners only), seg controls 8/6.
- No shadows except sheets (backdrop dim `rgba(17,17,17,.35)`). No gradients (except the water glass fill).
- Touch targets ≥ 44×44. Primary buttons 54–56 high, full width.

## 3. Components
| Component | Spec |
| --- | --- |
| Primary button `.btn` | Black, white 17/700, full width, radius 10. One per screen. |
| Secondary `.btn.outline` / `.btn.quiet` | White with ink or line border. |
| Text link `.link` | Underlined 14/600, for destructive-adjacent or rare actions. |
| List row `.li` | Thumb 44–48 · name 16/600 · value right in Archivo Narrow 18 · divider `--line2`. Whole row is the tap target. |
| Thumb | Square, `--media` ground, `object-fit: cover`. No picture → `--soft` square with the list number or a camera icon. The user's own photo overrides. |
| Demo | Start/end poses alternating every 1.4 s on `--media`; seg control "1 · Start / 2 · Bottom" bottom-left (tap = hold that pose); pause bottom-right. |
| Stats row `.stats` | 2–4 columns, top border ink, dividers between, big Narrow number + 12 px label. |
| Seg control `.seg` | Pill group, selected = ink fill. Yes/No, language, units. |
| Underline tabs | Text tabs with 3 px ink underline for the selected one (Learn filters, Plan days). |
| Sheet | Bottom sheet, max 90 dvh, Escape/backdrop closes, focus moves inside. Used for log set, edit item, busy choices, check-in. |
| Toast | Ink pill above the tab bar, 2.4 s; with an action (Undo) 10 s. |
| Tab bar | 5 tabs, 24 px icons + 11 px label; active = ink 700 + 18×3 accent mark above the icon. |
| Progress line | 3 px accent bar under the top of player screens. |

## 4. Screens

### Today (`/`)
- Top: date · week x of 10 (small), profile button.
- Title: "Day 4" + day name in `--ink2`.
- Hero picture of the first main exercise, full width, 190 high, caption chip.
- Meta line: n exercises · about m min · k new to you (accent).
- Primary: **Start workout** (or **Resume workout** when an active workout exists, with a progress line "5 of 9 done").
- "Up next" list: next 3 exercises with thumbs; "See all n" → Preview.
- Bottom strip: water (n of 16, + button) | next meal.
- **States:** after today's workout is done → hero becomes a done panel ("Day 4 done · 46 min · next: Friday, Day 5"), primary changes to **See summary**; optional "Do another workout" link. Rest day (not a training weekday, M3) → rest-day panel with stretch suggestion.

### Preview (`/workout/:dayId/preview`)
Title, time/sets/rest line, "Bring: …" equipment line, full list with thumbs and "New to you · guide opens first", primary **Begin with the warm-up**. Circuits shown as grouped rows: a group header "Circuit · 3 rounds" with the 3 exercises indented.

### Player (`/workout/:dayId`)
Phases per WORKOUT_ENGINE.md.
- **Task:** progress line · top bar (close, "Exercise 3 of 9" or "Circuit 2 · round 1 of 3", Pain in accent-ink) · Demo 300 high · name + "Set 2 of 3" · set bars · stats row (reps | kg) or big timer · coach line (suggestion) · 4 helpers (How to, Form check, Easier, Swap) · bottom: primary **Log set 2** + quiet **Busy?**. Timed: **Start timer** / Pause + Done.
- **Log sheet:** reps stepper, weight stepper (step 2 kg dumbbells, 1 kg otherwise), "How many more could you have done?" 4+ / 2–3 / 0–1.
- **Busy sheet:** Do it later (default) · Do something else now (picker list) · Use another exercise.
- **Rest:** huge countdown, accent bar draining, +15 s, next-up card with thumb, primary **Skip rest**. Transition rest (circuits): smaller, title "Next station", 15 s.
- **Review:** "Almost done", unfinished list with Do now, primary **Finish workout**.
- **Top-bar menu (M1):** This workout (log list with edit), End workout.

### Summary
Accent line top, day label, "Workout done.", stats row (exercises, sets, minutes), records list, next-time suggestions in a `--soft` note, streak line (M2), primary **Back to Today**.

### Guide (`/guide/:id`)
Close · title + other-language name · group · equipment · two pictures side by side with "1 Start / 2 Bottom" captions · Works (muscles) · Do it (numbered steps, accent numbers) · Breathing note · Tips · Easier/Harder rows with thumbs · Picking your weight (3-cell scale) · Stop if (accent-ink title) · Add your own photo · RepDB credit · fixed bottom: Add to plan | Got it. Burmese mode shows a note when steps are English.

### Plan, Learn, Food, Progress, Settings, Onboarding
As built in v0.1; follow the same rules. Learn is a 2-column picture grid. Progress: weight number + chart, month calendar (done days = ink squares, today = accent outline), measurements table (start, latest, change), history.

## 5. States (every screen)
| State | Pattern |
| --- | --- |
| Loading | Skeleton blocks in `--soft` matching the layout (title bar, hero 190, 3 list rows). Never a blank screen. |
| Empty | One sentence + one action. Progress: "Your first check-in starts your chart" + **Check in**. History: "Finish a workout and it shows up here." |
| Error | Inline note in `--soft` with what happened and a retry; sync errors never block the UI. |
| Offline | Nothing changes visually; Settings → Sync shows "Waiting for connection". |

## 6. Motion and feedback
- Screen changes: 160 ms fade + 8 px slide (forward from right, back to left). Sheets: 200 ms slide up. Respect `prefers-reduced-motion` (no motion).
- Pressed state on every button: scale 0.98 + darker fill, 80 ms.
- Set logged: the set bar fills with a 200 ms ease; short vibration (Android).
- Rest last 3 s: tick per second; end: tone + vibration; the number pulses once.
- Record on summary: count-up of the number (400 ms), no confetti.

## 7. Accessibility
- Contrast ≥ 4.5:1 for text (tokens above pass). Accent orange only for graphics or ≥ 24 px bold.
- Real `<button>`/`<a>`/`<label>`; icon-only buttons have `aria-label` (translated).
- Timers use `role="timer"`; toasts `role="status"`.
- Images: exercise pictures have alt text "Name, start position / end position"; decorative thumbs `alt=""`.
- Text scales: test at 200% browser zoom; no fixed heights on text containers.

## 8. Burmese
- Unicode only; font Noto Sans Myanmar (bundled).
- Allow ~30% longer strings and taller lines; never truncate exercise names, wrap instead.
- Numbers stay Arabic digits in UI numbers (reps, kg, timers) for scanability; Burmese digits allowed in prose.
- Date: use English month abbreviations in Burmese mode until a proper formatter is added (`my-MM` is not supported by most browsers).

## 9. Avoid (AI-made look)
Dark mode by default · cards around everything · every card the same weight · purple/indigo accents · gradients and glows · emoji icons · stick-figure or CSS-drawn imitation pictures · all-caps tracked eyebrows · centred everything · lorem or invented stats · Inter-only typography.
