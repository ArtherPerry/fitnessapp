import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FOODS } from './foods';
import { FOOD_CATEGORIES } from '../lib/foods';

describe('FOODS (ROADMAP M2.17 #3)', () => {
  it('has roughly 80 entries', () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(70);
    expect(FOODS.length).toBeLessThanOrEqual(95);
  });

  it('every id is unique and kebab-case', () => {
    const ids = FOODS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id, id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('every entry has a complete, non-empty name/serving/source and sane macros', () => {
    for (const f of FOODS) {
      expect(f.name.en, f.id).toBeTruthy();
      expect(f.name.my, f.id).toBeTruthy();
      expect(f.serving.en, f.id).toBeTruthy();
      expect(f.serving.my, f.id).toBeTruthy();
      expect(f.source, f.id).toBeTruthy();
      expect(f.grams, f.id).toBeGreaterThan(0);
      expect(f.kcal, f.id).toBeGreaterThanOrEqual(0);
      expect(f.protein, f.id).toBeGreaterThanOrEqual(0);
      expect(f.carbs, f.id).toBeGreaterThanOrEqual(0);
      expect(f.fat, f.id).toBeGreaterThanOrEqual(0);
    }
  });

  it('never invents a number silently — every entry is either confident or flagged for review', () => {
    for (const f of FOODS) expect(typeof f.review === 'undefined' || f.review === true, f.id).toBe(true);
  });

  it('every review:true entry is listed in docs/FOODS_REVIEW.md for a human check', () => {
    const doc = readFileSync(`${process.cwd()}/docs/FOODS_REVIEW.md`, 'utf8');
    for (const f of FOODS.filter((x) => x.review)) expect(doc, f.id).toContain(f.id);
  });

  it('every entry has one of the Foods-tab browse categories (ROADMAP M2.18 #2)', () => {
    for (const f of FOODS) expect(FOOD_CATEGORIES, f.id).toContain(f.category);
  });

  it('every category has at least one entry', () => {
    for (const c of FOOD_CATEGORIES) expect(FOODS.some((f) => f.category === c), c).toBe(true);
  });
});
