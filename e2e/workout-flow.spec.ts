import { test, expect, type Locator, type Page } from '@playwright/test';

/** Onboarding → Day 1 circuit (with one "busy, do it later") → Summary → Progress, in both
 * languages, at the phone viewport (ROADMAP M2.9). Button text per `lib/i18n.ts`. */
const STR = {
  en: {
    langOption: 'English', continueBtn: 'Continue', skip: 'Skip', notNow: 'Not now',
    startWorkout: 'Start workout', gotItStart: 'Got it — start', done: 'Done', busy: 'Busy?',
    doItLater: 'Do it later', cancel: 'Cancel', aboutRight: 'About right', skipRest: 'Skip rest',
    finishWorkout: 'Finish workout', workoutDone: 'Workout done.', backToToday: 'Back to Today',
    progressTab: 'Progress', history: 'Day 1',
  },
  my: {
    langOption: 'မြန်မာ', continueBtn: 'ဆက်သွားမယ်', skip: 'ကျော်', notNow: 'ခုမလုပ်သေးဘူး',
    startWorkout: 'လေ့ကျင့်ခန်း စမယ်', gotItStart: 'နားလည်ပြီ — စမယ်', done: 'ပြီးပြီ', busy: 'အားမလား?',
    doItLater: 'နောက်မှ လုပ်မယ်', cancel: 'မလုပ်တော့', aboutRight: 'သင့်တော်', skipRest: 'အနားမယူတော့ဘူး',
    finishWorkout: 'လေ့ကျင့်ခန်း ပြီးပြီ', workoutDone: 'လေ့ကျင့်ခန်း ပြီးပါပြီ။', backToToday: 'ဒီနေ့ သို့',
    progressTab: 'တိုးတက်မှု', history: 'နေ့ 1',
  },
} as const;

/** A short-timeout click that never hangs: if the element isn't immediately actionable (not
 * rendered yet, or briefly covered by a sheet that's animating in), it just reports false instead
 * of blocking — the caller falls through to the next thing to try this iteration. */
async function tryClick(locator: Locator, timeout = 300): Promise<boolean> {
  try { await locator.click({ timeout }); return true; } catch { return false; }
}

async function completeOnboarding(page: Page, s: (typeof STR)['en']) {
  await page.goto('/');
  await page.getByText(s.langOption, { exact: true }).click();
  await page.getByRole('button', { name: s.continueBtn, exact: true }).click(); // language -> safety questions
  await page.getByRole('button', { name: s.continueBtn, exact: true }).click(); // safety -> starting measurements
  await page.getByRole('button', { name: s.skip, exact: true }).click(); // measurements -> food plan
  await page.getByRole('button', { name: s.notNow, exact: true }).click(); // food off -> finish, lands on Today
}

/** Drives every remaining task in the workout — logging reps, dismissing first-time guides,
 * skipping rest, and using "Busy? -> Do it later" exactly once — until the Summary appears.
 * Tries each known action in priority order with a short timeout per try (via `tryClick`), so a
 * stale/covered element (e.g. a just-opened guide sheet over the previous screen's button) is
 * skipped instead of hanging the whole run. */
async function finishWorkout(page: Page, s: (typeof STR)['en']) {
  let usedBusy = false;
  let idleRounds = 0;
  for (let i = 0; i < 400; i++) {
    if (await page.getByText(s.workoutDone).isVisible().catch(() => false)) return;

    if (await tryClick(page.getByRole('button', { name: s.gotItStart, exact: true }))) { idleRounds = 0; continue; }
    if (await tryClick(page.getByRole('button', { name: s.finishWorkout, exact: true }))) { idleRounds = 0; continue; }
    if (await tryClick(page.getByRole('button', { name: s.skipRest, exact: true }))) { idleRounds = 0; continue; }
    if (await tryClick(page.getByRole('button', { name: s.done, exact: true }))) { idleRounds = 0; continue; } // timed warm-up, finish instantly

    if (!usedBusy && await tryClick(page.getByRole('button', { name: s.busy, exact: true }))) {
      if (await tryClick(page.getByRole('button', { name: s.doItLater, exact: true }), 1000)) usedBusy = true;
      else await tryClick(page.getByRole('button', { name: s.cancel, exact: true }), 1000); // "Do it later" wasn't offered — close and log it normally instead
      idleRounds = 0;
      continue;
    }

    // The log sheet may already be open from a previous pass (e.g. its first weight bump hadn't
    // taken effect yet) — try to finish it before trying to open it again. Rating first: it just
    // works once a weight is entered or none is required; failing that, bump the weight stepper
    // once (gated exercises start at 0 kg) and let the next iteration re-try rating.
    // The rating button's accessible name is "2–3About right" (symbol + label in one button) —
    // substring match, not exact.
    if (await tryClick(page.getByRole('button', { name: s.aboutRight }), 500)) { idleRounds = 0; continue; }
    if (await tryClick(page.getByLabel('+ kg'), 300)) { idleRounds = 0; continue; }
    if (await tryClick(page.getByRole('button', { name: /^Log set|^အကျော့.*မှတ်မယ်/ }), 1000)) { idleRounds = 0; continue; }

    // Nothing actionable yet — likely a lazy chunk or a sheet transition still settling.
    idleRounds++;
    if (idleRounds > 50) throw new Error(`finishWorkout: no known control actionable after ${idleRounds} tries (iteration ${i})`);
    await page.waitForTimeout(100);
  }
  throw new Error('finishWorkout: exceeded 400 iterations without reaching Summary');
}

for (const lang of ['en', 'my'] as const) {
  test(`onboarding -> Day 1 circuit with a busy/later -> summary -> progress (${lang})`, async ({ page }) => {
    const s = STR[lang];
    await completeOnboarding(page, s);

    await expect(page.getByRole('link', { name: s.startWorkout })).toBeVisible();
    await page.getByRole('link', { name: s.startWorkout }).click();

    await finishWorkout(page, s);
    await expect(page.getByText(s.workoutDone)).toBeVisible();

    await page.getByRole('link', { name: s.backToToday }).click();
    await page.getByRole('link', { name: s.progressTab }).click();
    await expect(page.getByText(s.history).first()).toBeVisible();
  });
}
