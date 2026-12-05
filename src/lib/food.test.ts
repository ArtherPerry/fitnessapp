import { describe, expect, it } from 'vitest';
import { handPortionMacros, handPortionsTotal, type HandPortions } from './food';

const zero: HandPortions = { protein: 0, carbs: 0, veg: 0, fat: 0 };

describe('handPortionMacros (ROADMAP M2.17 #2)', () => {
  it('uses male values by default (sex unknown) — never guesses, falls back to the documented default', () => {
    expect(handPortionMacros(null).protein).toEqual({ kcal: 130, protein: 24, carbs: 0, fat: 0 });
  });

  it('uses the lighter values for a woman', () => {
    expect(handPortionMacros('female').protein).toEqual({ kcal: 110, protein: 20, carbs: 0, fat: 0 });
  });

  it('male and female get the same carbs/veg/fat portions — only protein varies by sex', () => {
    const male = handPortionMacros('male');
    const female = handPortionMacros('female');
    expect(male.carbs).toEqual(female.carbs);
    expect(male.veg).toEqual(female.veg);
    expect(male.fat).toEqual(female.fat);
  });

  it('cupped carbs, fist veg and thumb fat match the spec', () => {
    const m = handPortionMacros('male');
    expect(m.carbs).toEqual({ kcal: 110, protein: 0, carbs: 25, fat: 0 });
    expect(m.veg).toEqual({ kcal: 25, protein: 0, carbs: 0, fat: 0 });
    expect(m.fat).toEqual({ kcal: 90, protein: 0, carbs: 0, fat: 9 });
  });
});

describe('handPortionsTotal (ROADMAP M2.17 #2)', () => {
  it('is all zero with no portions logged', () => {
    expect(handPortionsTotal(zero, 'male')).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });

  it('sums whole portions across all four groups', () => {
    const total = handPortionsTotal({ protein: 1, carbs: 1, veg: 1, fat: 1 }, 'male');
    expect(total).toEqual({ kcal: 130 + 110 + 25 + 90, protein: 24, carbs: 25, fat: 9 });
  });

  it('supports half steps, rounded to the nearest whole number for display/logging', () => {
    const total = handPortionsTotal({ protein: 1.5, carbs: 0.5, veg: 0, fat: 0 }, 'male');
    // 1.5 palms: 130*1.5=195 kcal, 24*1.5=36 g protein; 0.5 cupped: 110*0.5=55 kcal, 25*0.5=12.5 g carbs
    expect(total).toEqual({ kcal: 250, protein: 36, carbs: 13, fat: 0 });
  });

  it('uses the female palm value when sex is female', () => {
    const total = handPortionsTotal({ protein: 2, carbs: 0, veg: 0, fat: 0 }, 'female');
    expect(total).toEqual({ kcal: 220, protein: 40, carbs: 0, fat: 0 });
  });
});
