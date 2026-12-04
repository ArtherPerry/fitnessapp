import { test, expect, type Page } from '@playwright/test';
import { execSync, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';

/** Drives the real production build + service worker against a `vite preview` server on its own
 * port (the shared spec suite's dev server has no service worker at all) — build A, open it,
 * rebuild B in place with a different __COMMIT__, and confirm the whole update story: the banner
 * appears, is held on the Player route, reappears once that's left, and Reload lands on B
 * (ROADMAP M2.16 #7). */

const PORT = 4310;
const BASE = `http://localhost:${PORT}`;

function build(commit: string) {
  execSync('npm run build', { env: { ...process.env, COMMIT_SHA: commit }, stdio: 'pipe' });
}

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${BASE}/version.json`);
      if (r.ok) return;
    } catch { /* not listening yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('preview server did not start in time');
}

async function onboard(page: Page) {
  await page.goto(BASE);
  await page.getByText('English', { exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.getByRole('button', { name: 'Not now', exact: true }).click();
}

test.describe('Service worker update flow against a prod build (ROADMAP M2.16 #7)', () => {
  // The banner test rebuilds dist/ to commit B partway through — serial so that rebuild can never
  // race the version.json test's read of commit A's build.
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(120_000);
  let server: ChildProcessWithoutNullStreams;

  test.beforeAll(async () => {
    build('commita1a1a1a');
    server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
    await waitForServer();
  });

  test.afterAll(() => { server?.kill(); });

  test('/version.json bypasses the SPA fallback once the service worker is active (ROADMAP M2.16 fix #1)', async ({ page }) => {
    await onboard(page);
    // A plain fetch() was never caught by the SW's NavigationRoute in the first place -- only a
    // real browser navigation (page.goto) exercises the bug navigateFallbackDenylist fixes.
    const resp = await page.goto(`${BASE}/version.json`);
    const json = await resp!.json();
    expect(json).toMatchObject({ version: '0.2.0', commit: 'commita1a1a1a' });
  });

  test('shows the banner on a new deploy, holds it on the Player route, and Reload lands on the new build', async ({ page }) => {
    await onboard(page);
    await expect(page.getByRole('link', { name: 'Start workout' })).toBeVisible();

    // Deploy a new version while this tab is already open with build A's service worker active.
    build('commitb2b2b2b');

    // A fresh navigation re-registers and checks on start (ROADMAP M2.16 #2) — the same thing a
    // real re-opened tab (or the 30 min interval, or regaining focus) would do on its own; no need
    // to drive this through the "Check for updates" button to prove the mechanism works.
    await page.goto(BASE);
    await expect(page.getByText('A new version is ready.')).toBeVisible({ timeout: 20_000 });

    // Held while on the Player route — leaving mid-workout would lose the session.
    await page.getByRole('link', { name: 'Start workout' }).click();
    await expect(page).toHaveURL(/#\/workout\//);
    await expect(page.getByText('A new version is ready.')).toBeHidden();

    // Reappears once that route is left behind.
    await page.goBack();
    await expect(page.getByText('A new version is ready.')).toBeVisible();

    await Promise.all([
      page.waitForEvent('load', { timeout: 20_000 }),
      page.getByRole('button', { name: 'Reload', exact: true }).click(),
    ]);

    await page.goto(`${BASE}/#/settings`);
    await expect(page.getByText('commitb2b2b2b')).toBeVisible();
  });
});
