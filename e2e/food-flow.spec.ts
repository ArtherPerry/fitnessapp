import { test, expect, type Page } from '@playwright/test';

/** Food v2 UX (ROADMAP M2.18): add a Plate meal, add a food from Recent, and change the amount
 * before adding — the three scenarios named in the roadmap item. English only, gym mode (simplest
 * food plan to reach from onboarding; the plan choice itself isn't what these scenarios test). */
const S = {
  langOption: 'English', continueBtn: 'Continue', skip: 'Skip', useGymPlan: "Use my gym's plan",
  addFood: '+ Add food', plate: 'Plate', foods: 'Foods', save: 'Save', add: 'Add', search: 'Search food',
  chicken: 'Chicken', recent: 'Recent',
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

test('Food: add a Plate meal, add from Recent, and change the amount', async ({ page }) => {
  await completeOnboarding(page);
  await page.getByRole('link', { name: 'Food', exact: true }).click();

  // 1. Add a Plate meal, on Lunch (defaults to the Plate tab) — rice + a chicken piece + the
  // default oil level.
  await mealSection(page, 'Lunch').getByRole('button', { name: S.addFood }).click();
  const plateDialog = page.getByRole('dialog');
  await expect(plateDialog.getByRole('tab', { name: S.plate, exact: true })).toHaveAttribute('aria-selected', 'true');
  await plateDialog.getByRole('button', { name: '1', exact: true }).first().click(); // 1 rice bowl
  await plateDialog.getByRole('button', { name: S.chicken, exact: true }).click();
  await plateDialog.getByRole('button', { name: '1 pcs', exact: true }).click();
  await plateDialog.getByRole('button', { name: S.save, exact: true }).click();
  await expect(mealSection(page, 'Lunch').getByText(/Rice \+ Chicken curry \(1 pcs\)/)).toBeVisible();
  await expect(mealSection(page, 'Lunch').getByText('475 kcal').first()).toBeVisible();

  // 2. Change the amount before adding a food, on Breakfast — search, pick a result, bump the
  // preset serving amount from the default (1) to 2, and confirm the live stats double.
  await mealSection(page, 'Breakfast').getByRole('button', { name: S.addFood }).click();
  const foodsDialog = page.getByRole('dialog');
  await foodsDialog.getByRole('tab', { name: S.foods, exact: true }).click();
  await foodsDialog.getByRole('textbox', { name: S.search }).fill('Rice');
  await foodsDialog.locator('li').filter({ hasText: 'Rice' }).first().click();
  const kcalBefore = await foodsDialog.locator('.stats b').first().textContent();
  await foodsDialog.getByRole('button', { name: '2', exact: true }).click();
  const kcalAfter = await foodsDialog.locator('.stats b').first().textContent();
  expect(Number(kcalAfter)).toBe(Number(kcalBefore) * 2);
  await foodsDialog.getByRole('button', { name: S.add, exact: true }).click();
  await expect(mealSection(page, 'Breakfast').getByText(/Rice/)).toBeVisible();

  // 3. Add from Recent, on Snack — the rice just logged above should appear without searching.
  await mealSection(page, 'Snack').getByRole('button', { name: S.addFood }).click();
  const recentDialog = page.getByRole('dialog');
  await recentDialog.getByRole('tab', { name: S.foods, exact: true }).click();
  await expect(recentDialog.getByText(S.recent)).toBeVisible();
  await recentDialog.locator('li').filter({ hasText: 'Rice' }).first().click();
  await recentDialog.getByRole('button', { name: S.add, exact: true }).click();
  await expect(mealSection(page, 'Snack').getByText(/Rice/)).toBeVisible();
});
