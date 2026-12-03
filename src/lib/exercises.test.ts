import { describe, expect, it } from 'vitest';
import { BUILT_IN, MUSCLE_LABEL, muscle } from './exercises';
import { TEMPLATE } from '../data/template';

describe('Burmese guide text (ROADMAP M2.10)', () => {
  const templateIds = [...new Set(TEMPLATE.days.flatMap((d) => d.items.map((i) => i.ex)))];
  const byId = new Map(BUILT_IN.map((e) => [e.id, e]));

  it('every template exercise has stepsMy', () => {
    for (const id of templateIds) {
      const ex = byId.get(id);
      expect(ex, id).toBeTruthy();
      expect(ex!.stepsMy?.length, id).toBeGreaterThan(0);
    }
  });

  it('every template exercise has summaryMy', () => {
    for (const id of templateIds) {
      const ex = byId.get(id);
      expect(ex!.summaryMy, id).toBeTruthy();
    }
  });
});

describe('muscle() (ROADMAP M2.12 #2)', () => {
  it('returns the English label by default', () => {
    expect(muscle('gluteus_maximus')).toBe('glutes');
  });

  it('returns a Burmese label for every muscle key when lang is my', () => {
    for (const key of Object.keys(MUSCLE_LABEL)) {
      const my = muscle(key, 'my');
      expect(my, key).toBeTruthy();
      expect(my, key).not.toBe(muscle(key, 'en'));
    }
  });

  it('falls back to the raw key with underscores replaced for an unknown muscle', () => {
    expect(muscle('made_up_muscle', 'my')).toBe('made up muscle');
  });
});
