import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json';

/** The short commit shown in Settings → About (ROADMAP M2.16 #4). `COMMIT_SHA` lets the E2E suite
 * (#7) stamp two builds with different commits without making two real git commits; falls back to
 * 'dev' outside a git checkout (e.g. a from-scratch sandbox). */
function getCommit(): string {
  if (process.env.COMMIT_SHA) return process.env.COMMIT_SHA;
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'dev';
  }
}

/** `dist/version.json` — lets you check what's actually live by opening /version.json directly,
 * independent of the service worker and of whatever the running tab's JS thinks `__COMMIT__` is
 * (ROADMAP M2.16 #5). Not precached (Workbox's globPatterns doesn't match `.json`) and served
 * no-cache (`public/_headers`), so it's never stale. */
function versionJsonPlugin(version: string, commit: string): Plugin {
  return {
    name: 'firstrep-version-json',
    apply: 'build',
    closeBundle() {
      const body = JSON.stringify({ version, commit, builtAt: new Date().toISOString() });
      writeFileSync('./dist/version.json', body);
    },
  };
}

type ExerciseImage = { pose: string; src: string };
type ExerciseRow = { id: string; images?: ExerciseImage[] };

/** Every image a workout could need with zero signal: the gym template's 5 days and the 7 home/
 * yoga routines (ROADMAP M2.15 #2). Everything else in `ex/` is a Learn-browsing or swap-sheet
 * picture — those load fine over a flaky connection and don't justify bloating the install. */
async function templateAndRoutineImages(): Promise<{ url: string; revision: string }[]> {
  const { TEMPLATE } = await import('./src/data/template.ts');
  const { ROUTINES } = await import('./src/data/routines.ts');
  const neededIds = new Set<string>();
  for (const day of TEMPLATE.days) for (const item of day.items) neededIds.add(item.ex);
  for (const routine of ROUTINES) for (const item of routine.items) neededIds.add(item.ex);

  const exercises: ExerciseRow[] = JSON.parse(readFileSync('./src/data/exercises.json', 'utf8'));
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const urls = new Set<string>();
  for (const id of neededIds) for (const img of byId.get(id)?.images ?? []) urls.add(img.src);

  return [...urls].map((url) => ({ url, revision: createHash('md5').update(readFileSync(`./public/${url}`)).digest('hex') }));
}

export default defineConfig(async () => ({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __COMMIT__: JSON.stringify(getCommit()) },
  plugins: [
    react(),
    versionJsonPlugin(pkg.version, getCommit()),
    VitePWA({
      // 'autoUpdate' would swap the service worker (and the exercise data it serves offline)
      // under a workout in progress with no warning (ROADMAP M2.16) — 'prompt' leaves the new SW
      // waiting until the user taps Reload in the update banner (App.tsx's UpdatePrompt).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'FirstRep',
        short_name: 'FirstRep',
        description: 'Your gym plan, one set at a time.',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Old precached entries from a prior version are dropped once the new SW activates
        // (cleanupOutdatedCaches), and the new SW takes control of already-open tabs immediately
        // after that (clientsClaim) — but it still only activates once the user taps Reload,
        // since skipWaiting is left at its default false (ROADMAP M2.16 #1).
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        // Opening /version.json directly is a browser *navigation*, same as opening any route —
        // without this, Workbox's SPA fallback (NavigationRoute) serves index.html for it like
        // any other unknown path, so the whole point of #5 (checking what's actually live) breaks
        // under an installed SW. Only the navigation (typed-URL / link) case needs this: a plain
        // fetch() for /version.json was never caught by NavigationRoute in the first place.
        navigateFallbackDenylist: [/^\/version\.json$/],
        // App shell, fonts and icons are precached as before, but exercise pictures are not swept
        // in bulk any more — only the ~140 the gym template and the 7 routines actually use are
        // added explicitly below (ROADMAP M2.15 #2); the other 240+ fall through to runtimeCaching.
        globPatterns: ['**/*.{js,css,html,woff2}'],
        globIgnores: ['ex/**'],
        additionalManifestEntries: await templateAndRoutineImages(),
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/ex\/.*\.webp$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'ex-images', expiration: { maxEntries: 600 } },
          },
        ],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  test: { environment: 'jsdom', globals: false, exclude: ['**/node_modules/**', 'e2e/**'], setupFiles: ['./src/test-setup.ts'] },
}));
