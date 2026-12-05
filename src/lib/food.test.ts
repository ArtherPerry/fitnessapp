import { describe, expect, it } from 'vitest';
import {
  EMPTY_PLATE, gymMealMacros, isDayLogged, loggingStreak, plateMacros, recentFoodIds,
  recentIntakeAverage, sameAsYesterday, sumMacros, yesterdayKey, type PlateState,
} from './food';
import type { FoodLog } from './types';

describe('plateMacros (ROADMAP M2.18 #3)', () => {
  it('is all zero for an empty plate', () => {
    expect(plateMacros(EMPTY_PLATE)).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });

  it('counts rice bowls alone (no curry, no oil)', () => {
    expect(plateMacros({ ...EMPTY_PLATE, riceBowls: 1 })).toEqual({ kcal: 260, protein: 5, carbs: 57, fat: 0 });
  });

  it('supports half-bowl steps', () => {
    expect(plateMacros({ ...EMPTY_PLATE, riceBowls: 0.5 })).toEqual({ kcal: 130, protein: 3, carbs: 29, fat: 0 });
  });

  it('counts a curry protein\'s pieces plus its oil', () => {
    const state: PlateState = { ...EMPTY_PLATE, protein: 'chicken', proteinCount: 2, oil: 'normal' };
    // 2 chicken pieces: 125*2=250 kcal, 16*2=32 g protein, 7*2=14 g fat; + normal oil 90 kcal/10 g fat
    expect(plateMacros(state)).toEqual({ kcal: 340, protein: 32, carbs: 0, fat: 24 });
  });

  it('never counts oil when no protein is picked, even if an oil level is set', () => {
    expect(plateMacros({ ...EMPTY_PLATE, oil: 'oily' })).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });

  it('an egg "piece" is a whole egg, scaled the same way as a meat piece', () => {
    const state: PlateState = { ...EMPTY_PLATE, protein: 'egg', proteinCount: 2, oil: 'light' };
    // 2 eggs: 78*2=156 kcal, 6*2=12 g protein, 1*2=2 g carbs, 5*2=10 g fat; + light oil 45 kcal/5 g fat
    expect(plateMacros(state)).toEqual({ kcal: 201, protein: 12, carbs: 2, fat: 15 });
  });

  it('adds vegetables, soup and a fried side independently of the curry', () => {
    expect(plateMacros({ ...EMPTY_PLATE, vegetables: 'boiled' })).toEqual({ kcal: 45, protein: 2, carbs: 8, fat: 0 });
    expect(plateMacros({ ...EMPTY_PLATE, vegetables: 'stir-fried' })).toEqual({ kcal: 110, protein: 3, carbs: 10, fat: 7 });
    expect(plateMacros({ ...EMPTY_PLATE, soup: true })).toEqual({ kcal: 30, protein: 1, carbs: 4, fat: 1 });
    expect(plateMacros({ ...EMPTY_PLATE, friedSide: true })).toEqual({ kcal: 180, protein: 6, carbs: 16, fat: 10 });
  });

  it('a full plate sums every part (rice, curry + oil, stir-fried veg, soup, fried side)', () => {
    const state: PlateState = {
      riceBowls: 1, protein: 'chicken', proteinCount: 2, oil: 'normal', vegetables: 'stir-fried', soup: true, friedSide: true,
    };
    // rice 260/5/57/0 + chicken(2) 250/32/0/14 + oil 90/0/0/10 + veg 110/3/10/7 + soup 30/1/4/1 + fried side 180/6/16/10
    expect(plateMacros(state)).toEqual({ kcal: 920, protein: 47, carbs: 87, fat: 42 });
  });
});

const log = (over: Partial<FoodLog> = {}): FoodLog => ({
  id: 'x', updatedAt: 1, date: '2026-01-02', meal: 'breakfast', kind: 'plate', label: 'Test item',
  qty: 1, kcal: 130, protein: 24, carbs: 0, fat: 0, foodId: null, ...over,
});

describe('sumMacros (ROADMAP M2.17 #4)', () => {
  it('is zero for no items', () => { expect(sumMacros([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 }); });
  it('adds every field across items', () => {
    expect(sumMacros([log({ kcal: 100, protein: 10, carbs: 5, fat: 2 }), log({ kcal: 50, protein: 5, carbs: 3, fat: 1 })]))
      .toEqual({ kcal: 150, protein: 15, carbs: 8, fat: 3 });
  });
});

describe('yesterdayKey (ROADMAP M2.17 #4)', () => {
  it('steps back one calendar day', () => { expect(yesterdayKey('2026-03-01')).toBe('2026-02-28'); });
  it('crosses a year boundary', () => { expect(yesterdayKey('2026-01-01')).toBe('2025-12-31'); });
});

describe('sameAsYesterday (ROADMAP M2.17 #4)', () => {
  it('copies yesterday\'s logs for this meal onto today, as new unsaved rows', () => {
    const logs = [log({ id: 'y1', date: '2026-01-01', meal: 'breakfast', label: 'Rice', kcal: 260, protein: 5 })];
    const rows = sameAsYesterday(logs, 'breakfast', '2026-01-02');
    expect(rows).toEqual([{ date: '2026-01-02', meal: 'breakfast', kind: 'plate', label: 'Rice', qty: 1, kcal: 260, protein: 5, carbs: 0, fat: 0, foodId: null }]);
  });

  it('ignores other meals and other days', () => {
    const logs = [
      log({ id: 'y1', date: '2026-01-01', meal: 'lunch' }), // wrong meal
      log({ id: 'y2', date: '2025-12-31', meal: 'breakfast' }), // wrong day (2 days back)
    ];
    expect(sameAsYesterday(logs, 'breakfast', '2026-01-02')).toEqual([]);
  });
});

describe('gymMealMacros (ROADMAP M2.17 #5)', () => {
  it('uses the gym plan\'s own per-meal kcal/protein, with carbs/fat split by the same ratio as splitMeals', () => {
    expect(gymMealMacros('breakfast')).toEqual({ kcal: 450, protein: 37, carbs: 32, fat: 19 });
    expect(gymMealMacros('lunch')).toEqual({ kcal: 600, protein: 43, carbs: 43, fat: 26 });
    expect(gymMealMacros('snack')).toEqual({ kcal: 150, protein: 0, carbs: 11, fat: 6 });
    expect(gymMealMacros('dinner')).toEqual({ kcal: 300, protein: 43, carbs: 21, fat: 13 });
  });
});

describe('isDayLogged (ROADMAP M2.17 #6)', () => {
  it('is false with no meals logged', () => { expect(isDayLogged([], '2026-03-01')).toBe(false); });
  it('is false with only one meal logged', () => {
    expect(isDayLogged([log({ date: '2026-03-01', meal: 'breakfast' })], '2026-03-01')).toBe(false);
  });
  it('is true with two distinct meals logged', () => {
    const logs = [log({ id: 'a', date: '2026-03-01', meal: 'breakfast' }), log({ id: 'b', date: '2026-03-01', meal: 'lunch' })];
    expect(isDayLogged(logs, '2026-03-01')).toBe(true);
  });
  it('ignores deleted logs and logs on other days', () => {
    const logs = [
      log({ id: 'a', date: '2026-03-01', meal: 'breakfast' }),
      log({ id: 'b', date: '2026-03-01', meal: 'lunch', deletedAt: 1 }),
      log({ id: 'c', date: '2026-03-02', meal: 'dinner' }),
    ];
    expect(isDayLogged(logs, '2026-03-01')).toBe(false);
  });
});

describe('loggingStreak (ROADMAP M2.17 #6)', () => {
  it('is 0 with nothing logged', () => { expect(loggingStreak([], '2026-03-05')).toBe(0); });

  it('counts consecutive logged days back from today', () => {
    const logs = ['2026-03-05', '2026-03-04', '2026-03-03'].flatMap((d) => [
      log({ id: `${d}-b`, date: d, meal: 'breakfast' }),
      log({ id: `${d}-l`, date: d, meal: 'lunch' }),
    ]);
    expect(loggingStreak(logs, '2026-03-05')).toBe(3);
  });

  it('stops at the first gap', () => {
    const logs = ['2026-03-05', '2026-03-04'].flatMap((d) => [
      log({ id: `${d}-b`, date: d, meal: 'breakfast' }),
      log({ id: `${d}-l`, date: d, meal: 'lunch' }),
    ]);
    // 2026-03-03 has nothing logged, so the streak stops there even though 03-02 has 2 meals
    logs.push(log({ id: 'old-b', date: '2026-03-02', meal: 'breakfast' }), log({ id: 'old-l', date: '2026-03-02', meal: 'lunch' }));
    expect(loggingStreak(logs, '2026-03-05')).toBe(2);
  });

  it('does not break the streak if today itself is not yet logged', () => {
    const logs = ['2026-03-04', '2026-03-03'].flatMap((d) => [
      log({ id: `${d}-b`, date: d, meal: 'breakfast' }),
      log({ id: `${d}-l`, date: d, meal: 'lunch' }),
    ]);
    expect(loggingStreak(logs, '2026-03-05')).toBe(2);
  });
});

describe('recentIntakeAverage (ROADMAP M2.17 #6)', () => {
  it('is null with no logged days in the window', () => { expect(recentIntakeAverage([], '2026-03-05', 7)).toBeNull(); });

  it('averages macros across logged days only, ignoring unlogged days in the window', () => {
    const logs = [
      log({ id: 'a1', date: '2026-03-05', meal: 'breakfast', kcal: 300, protein: 20, carbs: 30, fat: 10 }),
      log({ id: 'a2', date: '2026-03-05', meal: 'lunch', kcal: 500, protein: 30, carbs: 50, fat: 15 }),
      log({ id: 'b1', date: '2026-03-04', meal: 'breakfast', kcal: 200, protein: 10, carbs: 20, fat: 5 }),
      log({ id: 'b2', date: '2026-03-04', meal: 'lunch', kcal: 400, protein: 20, carbs: 40, fat: 10 }),
      // 2026-03-03: only one meal, so it's not a "logged day" and shouldn't count
      log({ id: 'c1', date: '2026-03-03', meal: 'breakfast', kcal: 1000, protein: 100, carbs: 100, fat: 100 }),
    ];
    const result = recentIntakeAverage(logs, '2026-03-05', 7);
    expect(result).toEqual({ loggedDays: 2, avg: { kcal: 700, protein: 40, carbs: 70, fat: 20 } });
  });

  it('only looks back the given number of days', () => {
    const logs = [
      log({ id: 'a1', date: '2026-03-05', meal: 'breakfast', kcal: 300, protein: 20, carbs: 30, fat: 10 }),
      log({ id: 'a2', date: '2026-03-05', meal: 'lunch', kcal: 300, protein: 20, carbs: 30, fat: 10 }),
      // 10 days back — outside a 7-day window
      log({ id: 'old1', date: '2026-02-23', meal: 'breakfast', kcal: 9999, protein: 999, carbs: 999, fat: 999 }),
      log({ id: 'old2', date: '2026-02-23', meal: 'lunch', kcal: 9999, protein: 999, carbs: 999, fat: 999 }),
    ];
    expect(recentIntakeAverage(logs, '2026-03-05', 7)).toEqual({ loggedDays: 1, avg: { kcal: 600, protein: 40, carbs: 60, fat: 20 } });
  });
});

describe('recentFoodIds (ROADMAP M2.17 #4)', () => {
  it('lists distinct food ids, most recently logged first', () => {
    const logs = [
      log({ id: 'a', kind: 'food', foodId: 'rice', updatedAt: 1 }),
      log({ id: 'b', kind: 'food', foodId: 'egg-boiled', updatedAt: 3 }),
      log({ id: 'c', kind: 'food', foodId: 'rice', updatedAt: 2 }), // rice again, more recently than 'a'
    ];
    expect(recentFoodIds(logs)).toEqual(['egg-boiled', 'rice']);
  });

  it('ignores hand/quick/barcode logs (no foodId) and respects the limit', () => {
    const logs = Array.from({ length: 10 }, (_, i) => log({ id: `f${i}`, kind: 'food', foodId: `food-${i}`, updatedAt: i }));
    expect(recentFoodIds([...logs, log({ id: 'h', kind: 'plate', foodId: null })], 3)).toEqual(['food-9', 'food-8', 'food-7']);
  });

  it('defaults to the last 10 (ROADMAP M2.18 #2)', () => {
    const logs = Array.from({ length: 12 }, (_, i) => log({ id: `f${i}`, kind: 'food', foodId: `food-${i}`, updatedAt: i }));
    expect(recentFoodIds(logs)).toEqual(['food-11', 'food-10', 'food-9', 'food-8', 'food-7', 'food-6', 'food-5', 'food-4', 'food-3', 'food-2']);
  });
});
