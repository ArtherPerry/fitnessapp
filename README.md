# FirstRep

A personal workout app for a first-time gym-goer. It runs a 10-week, 5-day gym plan one set at a time, with clear start and end pictures for every move, rest timers, weight suggestions, a food checklist and progress tracking. English and Burmese.

It is an installable web app (PWA). Everything is saved on the phone first, so it works in the gym with no signal. Sync between devices through Supabase is optional.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # production build in dist/
```

Node 20 or newer.

## Put it on your phone

1. Build and host the `dist/` folder on any static host. Free options:
   - **Cloudflare Pages**: connect the repo, build command `npm run build`, output `dist`.
   - **Vercel** or **Netlify**: same settings.
2. Open the site on your phone.
   - iPhone (Safari): Share → *Add to Home Screen*.
   - Android (Chrome): menu → *Install app*.
3. Open it once while online; after that it works offline.

The app uses hash URLs (`/#/plan`), so no rewrite rules are needed.

## Turn on sync (optional)

1. Create a free project at [supabase.com](https://supabase.com).
2. In the SQL editor, run `supabase/migrations/001_records.sql`.
3. In *Authentication → URL configuration*, add your site URL (and `http://localhost:5173` for development) to the redirect URLs.
4. Copy `.env.example` to `.env` and fill in the project URL and anon key from *Project settings → API*. Set the same two variables on your host.
5. Rebuild. In the app: profile icon → *Sync* → enter your email → open the link.

Free projects pause after a week without activity. `.github/workflows/keepalive.yml` pings the project twice a week: add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as repository secrets. If it ever pauses, the app keeps working and syncs again once you restore the project.

## How it is built

| Part | Choice |
| --- | --- |
| UI | React 18 + TypeScript, Vite |
| Offline | vite-plugin-pwa (Workbox) caches the app, fonts and all exercise pictures |
| Data on the phone | Dexie (IndexedDB): programs, days, items, sessions, set logs, check-ins, daily food/water, custom exercises, settings |
| Sync | Every write is queued in an outbox; push upserts to one `records` table, pull fetches rows newer than the last cursor. Newest `updatedAt` wins. Deletes are soft. |
| Security | Row-level security: each row is readable and writable by its owner only |

Folders:

```
src/data/        gym template, diet targets, generated exercise library (exercises.json)
src/lib/         db, sync, coaching rules (coach.ts), translations (i18n.ts)
src/screens/     Today, Preview, Player, Guide, Plan, Learn, Food, Progress, Settings, Onboarding
public/ex/       exercise pictures (start and end pose)
scripts/         build-exercises.py regenerates the library from the dataset
supabase/        SQL migration
```

### Coaching rules (`src/lib/coach.ts`)

- The next workout is the next day in the cycle; a missed day shifts the plan, it never doubles up.
- Weight suggestion: if every set of the last session hit its target and none felt *hard*, suggest one step up (2 kg for dumbbells and kettlebells, 5 kg for other leg moves, 2.5 kg otherwise). Two sessions in a row with a hard set: one step down. Suggestions are shown, never applied silently.

## Exercise pictures and steps

From the [RepDB](https://repdb.co) free tier: free for personal and commercial use inside apps, with the credit line "Exercise data by RepDB (repdb.co)" (shown in Settings and on each guide). Do not republish the pictures as a dataset.

Ten moves from the gym sheet have no picture yet (wood chop, hay bailer, reverse wood chop, high knee clap, squat and pick up, incline press machine, Arnold press machine, barbell shoulder press, march, step jack). Their steps are written for FirstRep, and you can add your own photo from each guide (stored on the phone).

To add or change exercises, edit the list in `scripts/build-exercises.py` and run:

```bash
git clone --depth 1 https://github.com/sergei-argutin/exercise-dataset /tmp/repdb
python3 scripts/build-exercises.py /tmp/repdb
```

## Not yet done

- Burmese step-by-step guide text (names and the whole interface are in Burmese; steps are English).
- Push reminders (workout time, water, meals).
- Trainer access.

FirstRep helps you train. It does not replace your trainer or doctor.
