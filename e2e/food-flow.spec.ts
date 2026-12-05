import { test, expect, type Page } from '@playwright/test';

/** Food v2 (ROADMAP M2.17): log a hand-portion meal, a food from search, and "Same as yesterday"
 * — the three scenarios named in the roadmap item. English only, gym mode (simplest food plan to
 * reach from onboarding; the plan choice itself isn't what these scenarios are testing). */
const S = {
  langOption: 'English', continueBtn: 'Continue', skip: 'Skip', useGymPlan: "Use my gym's plan",
  addToMeal: 'Add to this meal', hand: 'Hand', foods: 'Foods', save: 'Save', search: 'Search exercises',
  sameAsYesterday: 'Same as yesterday', handProtein: 'Palm of protein', handPortionsTitle: 'Hand portions',
} as const;

async function completeOnboarding(page: Page) {
  await page.goto('/');
  await page.getByText(S.langOption, { exact: true }).click();
  await page.getByRole('button', { name: S.continueBtn, exact: true }).click(); // language -> safety questions
  await page.getByRole('button', { name: S.continueBtn, exact: true }).click(); // safety -> starting measurements
  await page.getByRole('button', { name: S.skip, exact: true }).click(); // measurements -> food plan
  await page.getByText(S.useGymPlan, { exact: true }).click(); // food plan -> finish, lands on Today
}

function mealSection(page: Page, name: string) {
  return page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

test('Food: hand portion, food search, and same as yesterday', async ({ page }) => {
  await completeOnboarding(page);

  // Seed yesterday's lunch directly, so "Same as yesterday" has something to offer today.
  await page.evaluate(async () => {
    const m = await import('/src/lib/db.ts');
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await m.save('foodLogs', {
      id: m.uid(), date: y, meal: 'lunch', kind: 'quick', label: 'Chicken curry', qty: 1,
      kcal: 400, protein: 30, carbs: 20, fat: 15, foodId: null,
    });
  });

  await page.getByRole('link', { name: 'Food', exact: true }).click();

  // 1. Log a hand-portion meal, on Breakfast.
  await mealSection(page, 'Breakfast').getByRole('button', { name: S.addToMeal }).click();
  const handDialog = page.getByRole('dialog');
  await handDialog.getByRole('button', { name: `+ ${S.handProtein}`, exact: true }).click();
  await handDialog.getByRole('button', { name: `+ ${S.handProtein}`, exact: true }).click(); // two half-steps = 1 full portion
  await handDialog.getByRole('button', { name: S.save, exact: true }).click();
  await expect(mealSection(page, 'Breakfast').getByText(S.handPortionsTitle)).toBeVisible();
  await expect(mealSection(page, 'Breakfast').getByText('130 kcal').first()).toBeVisible();

  // 2. A food from search, on Dinner.
  await mealSection(page, 'Dinner').getByRole('button', { name: S.addToMeal }).click();
  const foodsDialog = page.getByRole('dialog');
  await foodsDialog.getByRole('tab', { name: S.foods, exact: true }).click();
  await foodsDialog.getByRole('textbox', { name: S.search }).fill('Rice');
  await foodsDialog.locator('li').filter({ hasText: 'Rice' }).first().click();
  await foodsDialog.getByRole('button', { name: S.save, exact: true }).click();
  await expect(mealSection(page, 'Dinner').getByText(/Rice/)).toBeVisible();

  // 3. "Same as yesterday", on Lunch (today has nothing logged there yet).
  await expect(mealSection(page, 'Lunch').getByText(S.sameAsYesterday)).toBeVisible();
  await mealSection(page, 'Lunch').getByText(S.sameAsYesterday).click();
  await expect(mealSection(page, 'Lunch').getByText('Chicken curry')).toBeVisible();
  await expect(mealSection(page, 'Lunch').getByText('400 kcal').first()).toBeVisible();
});
