import { test, expect, type Locator, type Page } from '@playwright/test';

/** Today -> a routine's Preview -> Player -> Summary, for one home and one yoga routine
 * (ROADMAP M2.15 #7). English only — the main onboarding/workout flow already covers both
 * languages (workout-flow.spec.ts); these two are about the routine-specific engine/UI paths. */
const S = {
  langOption: 'English', continueBtn: 'Continue', skip: 'Skip', notNow: 'Not now',
  gotItStart: 'Got it — start', done: 'Done', busy: 'Busy?', doItLater: 'Do it later',
  cancel: 'Cancel', aboutRight: 'About right', skipRest: 'Skip rest', finishWorkout: 'Finish workout',
  workoutDone: 'Workout done.', pain: 'Pain', painPlace: 'Knee', begin: 'Begin',
} as const;

async function tryClick(locator: Locator, timeout = 300): Promise<boolean> {
  try { await locator.click({ timeout }); return true; } catch { return false; }
}

async function completeOnboarding(page: Page) {
  await page.goto('/');
  await page.getByText(S.langOption, { exact: true }).click();
  await page.getByRole('button', { name: S.continueBtn, exact: true }).click();
  await page.getByRole('button', { name: S.continueBtn, exact: true }).click();
  await page.getByRole('button', { name: S.skip, exact: true }).click();
  await page.getByRole('button', { name: S.notNow, exact: true }).click();
}

/** Same driver as workout-flow.spec.ts's finishWorkout — reused as-is since a home routine plays
 * through the exact same straight/circuit blocks and button vocabulary as a gym day. */
async function finishWorkout(page: Page) {
  let usedBusy = false;
  let idleRounds = 0;
  for (let i = 0; i < 400; i++) {
    if (await page.getByText(S.workoutDone).isVisible().catch(() => false)) return;

    if (await tryClick(page.getByRole('button', { name: S.gotItStart, exact: true }))) { idleRounds = 0; continue; }
    if (await tryClick(page.getByRole('button', { name: S.finishWorkout, exact: true }))) { idleRounds = 0; continue; }
    if (await tryClick(page.getByRole('button', { name: S.skipRest, exact: true }))) { idleRounds = 0; continue; }
    if (await tryClick(page.getByRole('button', { name: S.done, exact: true }))) { idleRounds = 0; continue; }

    if (!usedBusy && await tryClick(page.getByRole('button', { name: S.busy, exact: true }))) {
      if (await tryClick(page.getByRole('button', { name: S.doItLater, exact: true }), 1000)) usedBusy = true;
      else await tryClick(page.getByRole('button', { name: S.cancel, exact: true }), 1000);
      idleRounds = 0;
      continue;
    }

    if (await tryClick(page.getByRole('button', { name: S.aboutRight }), 500)) { idleRounds = 0; continue; }
    if (await tryClick(page.getByLabel('+ kg'), 300)) { idleRounds = 0; continue; }
    if (await tryClick(page.getByRole('button', { name: /^Log set/ }), 1000)) { idleRounds = 0; continue; }

    idleRounds++;
    if (idleRounds > 50) throw new Error(`finishWorkout: no known control actionable after ${idleRounds} tries (iteration ${i})`);
    await page.waitForTimeout(100);
  }
  throw new Error('finishWorkout: exceeded 400 iterations without reaching Summary');
}

/** Dismisses a pose's first-time guide if shown, then uses Pain -> a body part to skip it
 * instantly instead of waiting out its real hold duration — only the one pose under test
 * (Supine Spinal Twist, below) needs a real timer to prove the engine auto-advances. */
async function skipPoseOnce(page: Page) {
  await tryClick(page.getByRole('button', { name: S.gotItStart, exact: true }), 500);
  await page.getByRole('button', { name: S.pain, exact: true }).click();
  await page.getByRole('button', { name: S.painPlace, exact: true }).click();
}

test('Today -> Home B circuit -> summary', async ({ page }) => {
  await completeOnboarding(page);

  await page.getByRole('link', { name: /Home B · Sweat circuit/ }).click();
  await expect(page.getByRole('link', { name: S.begin, exact: true })).toBeVisible();
  await page.getByRole('link', { name: S.begin, exact: true }).click();

  await finishWorkout(page);
  await expect(page.getByText(S.workoutDone)).toBeVisible();
  // Headed by the routine's own name, not a gym "Day N" (ROADMAP M2.15 #6).
  await expect(page.getByText('Home B · Sweat circuit')).toBeVisible();
});

test('Today -> Yoga evening -> hold with a side switch -> summary', async ({ page }) => {
  // The real 60 s hold for Supine Spinal Twist's Left round, plus every sheet/transition
  // animation around it, needs more than the config's already-generous 300 s default.
  test.setTimeout(360_000);
  await completeOnboarding(page);

  await page.getByRole('link', { name: /Yoga · Evening wind-down/ }).click();
  await expect(page.getByRole('link', { name: S.begin, exact: true })).toBeVisible();
  await page.getByRole('link', { name: S.begin, exact: true }).click();

  // Child's Pose, Cat-Cow, Reclined Butterfly: not the point of this test, skip them instantly.
  for (let i = 0; i < 3; i++) await skipPoseOnce(page);

  // Supine Spinal Twist is unilateral — let its Left round's real hold finish, to prove the
  // engine auto-advances through TIMER_DONE and the "switchSides" transition into Right, instead
  // of skipping past the one behavior this test exists to cover.
  await tryClick(page.getByRole('button', { name: S.gotItStart, exact: true }), 500);
  await expect(page.getByText('Left', { exact: true })).toBeVisible();
  await expect(page.getByText('Right', { exact: true })).toBeVisible({ timeout: 90_000 });

  // Knee-to-Chest Stretch, Legs-Up-the-Wall, Corpse Pose: skip to the end.
  for (let i = 0; i < 3; i++) await skipPoseOnce(page);

  await page.getByRole('button', { name: S.finishWorkout, exact: true }).click();
  await expect(page.getByText(S.workoutDone)).toBeVisible();
  await expect(page.getByText('Yoga · Evening wind-down')).toBeVisible();
});
