# Content: exercises, pictures, plan, food, translations

## 1. Exercise library
- Source of truth: the `E` list (and `OWN` steps) in `scripts/build-exercises.py`.
- Generated output: `src/data/exercises.json` (245 exercises: 73 gym + 172 home/yoga, §6) and `public/ex/*.webp` (~380 pictures). **Never edit these by hand.**
- Each exercise: `id` (kebab-case, stable forever: logs refer to it), `name {en,my}`, `equipment` (none, dumbbell, barbell, kettlebell, machine, cable, box, mat), `kind` (reps|time), `easier`/`harder` ids, `images` [{pose: start|peak|main, src}], `imageNote?` (caveat for a stand-in picture, e.g. "Picture shows the cable version" — §2), `summary`, `steps[]`, `tips[]`, `summaryMy?`/`stepsMy?`/`tipsMy?`/`breathingMy?` (Burmese guide text for the 45 template exercises — §5), `muscles[]`, `muscles2[]`, `group` (legs, chest, back, shoulders, arms, core, cardio, full), `level`, `source` (repdb|firstrep), `collection` (gym|home|yoga — Learn's filter, ROADMAP M2.15 #1), `unilateral?` (done one side at a time — the workout engine's `'hold'` blocks split these into Left/Right, ROADMAP M2.15 #3).

### Regenerate
```bash
git clone --depth 1 https://github.com/sergei-argutin/exercise-dataset /tmp/repdb
python3 scripts/build-exercises.py /tmp/repdb
```
The script asserts every `easier`/`harder` id exists.

### Add an exercise
1. Find the RepDB id: search `exercises.json` in the dataset by `name_en`.
2. Add a tuple to `E`: `(appId, English, Burmese, repdbId or None, equipment, kind, easier, harder)`.
3. If `repdbId` is None, add steps to `OWN` (summary, 4–6 steps, muscles, group). Write steps as one plain imperative sentence each.
4. Regenerate; run tests (`db.test.ts` checks every template exercise exists).
5. Never rename or delete an `appId` that has been used: old logs point at it. To retire one, keep it and drop it from the template.

## 2. Pictures
- RepDB free tier "flat" style: light-blue ground (`#d9f3fc`), start and end poses (`-start`, `-peak`) or one `-main`.
- Licence: free for personal and commercial in-app use with the visible credit **"Exercise data by RepDB (repdb.co)"** (Settings and each guide). Don't redistribute the pictures as a dataset. RepDB states AI tools were used in their production.
- **Missing (10) — resolved.** None of these had an exact RepDB entry. The `PICTURE` map in `scripts/build-exercises.py` gives each a stand-in picture and, where the setup shown differs from the real move, an `imageNote` — shown in small muted text directly under the picture in Guide, the Player "How to" sheet, and the auto-opened first-time guide (never in thumbnails):
  - **A similar RepDB movement** (same art style; `imageNote` explains the difference): `shoulder-press-bb` → `push-press`, `arnold-press-machine` → `machine-shoulder-press`, `incline-press-machine` → `incline-db-press`, `high-knee-clap` → `high-knees`, `squat-pick-up` → `bodyweight-squat`, `march` → `walking`, `step-jack` → `jumping-jacks`.
  - **free-exercise-db photos** ([github.com/yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db), Unlicense/public domain — no credit required, stored in `scripts/own-images/`): `wood-chop` (`cable-wood-chop`, no note needed), `reverse-wood-chop` (`cable-lift`, no note needed), `hay-bailer` (`cable-lift`, with a note that the picture is the cable version of the real dumbbell move).
  - **Still an option any time:** replace any of the ten with a real gym photo — same process as below; once an own photo exists for an id, drop its `PICTURE` entry (and `imageNote`, if any) from the script.
- To add your own gym photos (for any exercise, not just the ten above): front + side, start + end, square, 1080 px, plain wall. Export webp ~30 KB, name `<appId>-start.webp` / `-peak.webp`, put in `scripts/own-images/`, and add a `PICTURE` entry `('own', '<file stem>', note_or_None)` (or extend the script directly for a one-off).
- The user's own photo via the Guide (stored on the phone only, `media` table) always takes priority over any of the above, once added.
- Short clips (M3): 6–10 s loop, mp4/webm ≤ 600 KB, muted.

## 3. Gym template (`src/data/template.ts`)
From the gym's workout sheet (24 Nov 2026, 10 weeks, coach + guardian trainer listed on paper):

| Day | Name | Items | Notes |
| --- | --- | --- | --- |
| 1 | Circuit | stretch + 12 exercises, 3 × 20/16/12 | Sheet groups them 1-2-3 → four 3-exercise circuits (WORKOUT_ENGINE §2.1) |
| 2 | Upper body | stretch + 9, 3 × 15 | "Crunch + leg raise 3×15" listed under the table |
| 3 | Cardio | warm-up 10 min, 7 × 3 × 30 s, burpees 3 × 10, treadmill/bike 15 min, stretch | Circuit or straight: ask trainer |
| 4 | Lower body | warm-up 10 min + 8, 3 × 15 | |
| 5 | Full body | stretch + 11, 3 × 15, static stretch 10 min | |

Name mapping decisions (sheet → app): "Bend and lift" → dumbbell deadlift picture; "Pulldown CG FH" → close-grip lat pulldown; "Pulldown W FH" → wide-grip; "Low row" → seated cable row; "Knee up" → knee raise (captain's chair picture); "Calf" → dumbbell calf raise; "reverse plane chop" → reverse wood chop. Confirm with the trainer and fix in the script if any are wrong.

Handwritten notes on the sheet (translated): train 5 days a week; learn movement patterns correctly; ask the trainers when unsure.

## 4. Food (`template.ts`, `src/data/foods.ts`, ROADMAP M2.17)
Targets from the gym's diet sheet: 1500 kcal, protein 124 g, carbs 107 g, fat 64 g, water 4.08 L (16 × 250 ml). Meals: breakfast 450 kcal / 37 g protein, lunch 600 / 43, snack 150, dinner 300 / 43. Eat less after 7 pm; carbs earlier in the day. Avoid: fried food, extra salt, ready-made food, sweet drinks; be careful eating out. Gym portions listed in `PORTIONS` (kyattha = Burmese weight unit, ~16.3 g) — turned into one-tap "Gym breakfast/lunch/snack/dinner" log entries in gym mode (M2.17 #5), replacing the old tick-box checklist.

### Logging a meal (`foodLogs` table)
Four ways to log, each producing one `foodLogs` row (`kind`):
- **Plate** (`kind: 'plate'`, ROADMAP M2.18 #3, replacing the old hand-portion steppers) — a Myanmar curry-rice builder: rice bowls, one curry protein (piece/egg count + oil level), and independent vegetables/soup/fried-side toggles; math in `lib/food.ts#plateMacros`. Default tab when the meal is lunch or dinner (Foods is the default for breakfast/snack, where a plate of rice and curry is less likely).
- **Foods** (`kind: 'food'`, `foodId` set) — searched from `src/data/foods.ts`, qty = number of servings.
- **Quick** (`kind: 'quick'`) — just typed kcal/protein numbers, no food reference, for anything not worth looking up.
- **Barcode** (`kind: 'barcode'`, later) — Open Food Facts lookup, Android Chrome with `BarcodeDetector` only.

### Plate builder (`lib/food.ts`, ROADMAP M2.18 #3)
Every constant is documented in `lib/food.ts` itself; summary here for sourcing:
- **Rice** (0–2 bowls, ½ steps): one bowl (ပုဂံ) is the same figure as `data/foods.ts`'s `white-rice-bowl` — USDA FoodData Central, FAO/Myanmar Food Atlas for the bowl weight.
- **Curry protein** (chicken/pork/fish/mutton/beef/egg/tofu/beans, 1–4 pieces or 1–3 eggs): a piece is ~60g (a typical Myanmar curry piece, FAO/Myanmar Food Atlas), oil-free. Chicken/pork/beef/fish/tofu/beans are the same USDA-sourced per-100g values as their `data/foods.ts` equivalents (`chicken-thigh`, `pork-lean`, `beef-lean`, `fish-steamed`, `tofu-plain`, `lentils-cooked`), scaled to 60g; egg matches `egg-boiled`. **Mutton is estimated** — a generic USDA lean-lamb figure, since there's no `foods.ts` equivalent to scale from and no Myanmar-specific mutton curry source to hand.
- **Oil** (light/normal/oily → 5/10/20 g): standard nutrition science, fat = 9 kcal/g.
- **Vegetables**: `stir-fried` matches `data/foods.ts`'s `mixed-vegetables-stir-fry`; **`boiled` is estimated** (no added oil, no direct `foods.ts` equivalent).
- **Soup**: **estimated** — a generic light broth-and-vegetable side, no specific dish or source to cite.
- **Fried side**: matches `data/foods.ts`'s `pe-kyaw` (fried split-pea fritters, 3 pieces).

### `src/data/foods.ts`
~80 entries: common Myanmar dishes/ingredients (rice by bowl, curries, tea-shop items) plus basics (egg, chicken, fish, tofu, milk, fruit, bread). Each: `id`, `category` (the Foods tab's browse chip — `FoodCategory`, defined in `lib/foods.ts` not here, see that file's comment on why), `name {en,my}`, `serving {en,my}` (the unit a serving is counted in — bowl, piece, cup), `grams` (weight of one serving), `kcal`, `protein`, `carbs`, `fat`, `source` (named reference, or the ingredient breakdown for a mixed dish), `review?: true` (nutrients estimated, not read straight off a source — never silently invented).
`category` is one of `rice-curry` | `noodles` | `tea-shop` | `snacks-sweets` | `drinks` | `fruit` | `basics` (ROADMAP M2.18 #2) — picked for where a user would actually look for an item, not a strict nutrition grouping (a vegetable curry sits in `rice-curry`, not a separate "vegetables" bucket).

**Sourcing rule: never invent a number.** Every value traces to one of:
- Thai Food Composition Tables (Institute of Nutrition, Mahidol University, 2015) — closest regional match for Southeast Asian cooked dishes where Myanmar-specific data doesn't exist.
- ASEAN Food Composition Database.
- USDA FoodData Central — for basics (egg, milk, plain rice, fruit) with direct Western equivalents.
- FAO/Myanmar Food Atlas — household portion weights (what a "bowl" or "piece" actually weighs) where the nutrient source only gives per-100g.
A mixed dish's numbers are the sum of its listed ingredients at realistic home portions; the `source` field spells out that breakdown (e.g. "rice 1 cup (150g, USDA) + chicken curry 100g (Thai FCT) + oil 1 tsp"), not just a database name. Anything estimated by interpolation or a similar-dish stand-in gets `review: true` and a line in `docs/FOODS_REVIEW.md` for a human check before trusting it for real logging.

### Regenerating the review doc
`FOODS_REVIEW.md` is written by hand alongside `foods.ts` (no external dataset to regenerate from, unlike exercises) — when adding or correcting an entry, keep both in sync: add a line to the review doc for any new/changed `review: true` entry, remove it once confirmed and `review` is dropped.

### Eating-out guide (Learn → "Eating out" tab, M2.17 #7)
`src/data/eatingOut.ts` — `EATING_OUT`, short cards for common eating-out situations: tea shop, noodle shop, curry rice shop, street snacks, drinks — each with a lighter-swap suggestion and a portion tip, as `{en, my}` pairs (content data, not UI copy, so it lives here rather than in `i18n.ts`). Plain, encouraging tone; no food is labeled "bad" (CLAUDE.md: never shame skipped work or normal eating) — enforced by a banned-phrase check in `eatingOut.test.ts`. Rendered as a third tab on the Learn screen, alongside Exercises/Routines (the Food *tab* is for logging meals, so this guide sits in Learn instead of overloading it).

## 5. Translations
- UI: `src/lib/i18n.ts`, `en` is complete, `my` is complete (checked by a completeness test in `i18n.test.ts`).
- Exercise names: Burmese in the script (`E`).
- **Burmese guide text (M2.10) — done for the 45 template exercises.** `scripts/guides_my.json`, keyed by appId: `summary`, `steps[]`, `tips[]`, `breathing` (a per-exercise breathing cue — there was no English equivalent to translate, so this is new). A line can be a plain string or `{"text": ..., "review": true}` when the writer is unsure of the exact gym phrasing. `build-exercises.py` merges these into `exercises.json` as `summaryMy`/`stepsMy`/`tipsMy`/`breathingMy`, and writes every `review` line to `docs/GUIDES_MY_REVIEW.md` (grouped by exercise) so they can be checked against the English original. Guide and the Player "How to"/"Form check"/first-time-guide sheets use the `*My` fields when `lang = my` and `stepsMy` exists, else fall back to English (and Guide shows a small note that Burmese text is coming, same as before). `exercises.test.ts` checks every template exercise has `stepsMy` and `summaryMy`.
- To add Burmese guide text for an exercise outside the 45: add an entry to `guides_my.json` with the same shape, then regenerate.
- Style: friendly, simple Burmese a gym trainer would say, short imperative sentences; avoid literal word-by-word English; numbers (kg, reps, degrees) stay as digits.
- **Exercise name review (M2.15).** The ~197 home/yoga exercises imported for routines (§6) have Burmese names written straight into `E` like every other exercise; where the translator wasn't sure of the exact term (uncommon yoga poses especially), the name is `{"en": ..., "my": {"text": ..., "review": true}}` instead of a plain string, and `build-exercises.py` writes those to `docs/GUIDES_MY_REVIEW.md` alongside the guide-text review lines.

## 6. Routines (`src/data/routines.ts`)
- Source of truth: `src/data/routines.ts`, a pure data file — 7 built-in routines (`home-a`, `home-b`, `home-c`, `yoga-after-gym`, `yoga-morning`, `yoga-mobility`, `yoga-evening`), each `{ id, name: {en,my}, kind: 'home'|'yoga', minutes, blocks }`.
- Every exercise id referenced by a routine must exist in `exercises.json` — `routines.test.ts` checks this, so a routine can never point at a missing exercise.
- Routines pull from the ~197 home/yoga exercises imported in §1 (equipment `'none'`, no gym machine needed) plus existing bodyweight exercises already in the library (e.g. `bodyweight-squat`, `glute-bridge`, `plank`).
- A `'hold'` block (WORKOUT_ENGINE §2) is a sequence of timed poses with no log sheet or rating — used by every yoga routine. `home-a`/`home-b`/`home-c` use ordinary `straight`/`circuit` blocks like the gym template.
- To add a routine: add an entry to the array in `routines.ts` with valid exercise ids; no script regeneration needed since this file isn't generated.
