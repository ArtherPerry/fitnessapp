import { describe, expect, it } from 'vitest';
import { BUILT_IN, MUSCLE_LABEL, muscle, swapCandidates } from './exercises';
import { TEMPLATE } from '../data/template';
import type { Exercise } from './types';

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

describe('swapCandidates (ROADMAP M2.14 #1, M2.15 #1)', () => {
  const byId = new Map(BUILT_IN.map((e) => [e.id, e]));
  // A small synthetic catalog, independent of the real (and growing) library, so these tests don't
  // drift every time an import adds exercises that happen to share a group+kind with the fixture.
  const fakeEx = (overrides: Partial<Exercise> & { id: string }): Exercise => ({
    name: { en: overrides.id, my: overrides.id }, equipment: 'none', kind: 'reps', easier: null, harder: null,
    images: [{ pose: 'main', src: 'ex/x.webp' }], summary: '', steps: [], tips: [], muscles: ['core'], muscles2: [],
    group: 'core', level: 'beginner', source: 'firstrep', collection: 'home', ...overrides,
  });
  const target = fakeEx({ id: 'target', group: 'solo', kind: 'reps', easier: 'e1', harder: 'h1', muscles: ['glutes'] });
  const e1 = fakeEx({ id: 'e1', group: 'other', muscles: ['back'] });
  const h1 = fakeEx({ id: 'h1', group: 'other', muscles: ['back'] });
  const m1 = fakeEx({ id: 'm1', group: 'other', kind: 'time', muscles: ['glutes'] });
  const m2 = fakeEx({ id: 'm2', group: 'other', kind: 'time', muscles: ['glutes'] });
  const unrelated = fakeEx({ id: 'unrelated', group: 'other', muscles: ['forearms'] });
  const catalog = [target, e1, h1, m1, m2, unrelated];

  it('prefers same group+kind when there are enough of them (real catalog: lunges)', () => {
    const ex = byId.get('lunges')!;
    const result = swapCandidates(ex, BUILT_IN);
    expect(result).toHaveLength(5);
    for (const e of result) expect(e.group).toBe(ex.group);
    for (const e of result) expect(e.kind).toBe(ex.kind);
  });

  it('falls back to easier/harder, then same-primary-muscle, when nothing shares group+kind', () => {
    const result = swapCandidates(target, catalog);
    expect(result.map((e) => e.id)).toEqual(['e1', 'h1', 'm1', 'm2']);
  });

  it('never includes the exercise itself or duplicates across tiers', () => {
    // e1 also happens to share target's muscle, so it would otherwise appear again in tier 3.
    const e1AlsoGlutes = fakeEx({ id: 'e1', group: 'other', muscles: ['glutes'] });
    const result = swapCandidates(target, [target, e1AlsoGlutes, m1]);
    expect(result.map((e) => e.id)).toEqual(['e1', 'm1']);
  });

  it('caps at 5, filling from the earliest tier that has enough', () => {
    const many = Array.from({ length: 8 }, (_, i) => fakeEx({ id: `m${i}`, group: 'other', kind: 'time', muscles: ['glutes'] }));
    const result = swapCandidates(target, [target, ...many]);
    expect(result).toHaveLength(5);
  });

  it('every real exercise with a related entry in the catalog gets a non-empty list', () => {
    for (const ex of BUILT_IN) {
      const hasEasierHarder = ex.easier != null || ex.harder != null;
      const hasSameGroupKind = BUILT_IN.some((e) => e.id !== ex.id && e.group === ex.group && e.kind === ex.kind);
      const hasSameMuscle = ex.muscles[0] != null && BUILT_IN.some((e) => e.id !== ex.id && e.muscles[0] === ex.muscles[0]);
      if (!hasEasierHarder && !hasSameGroupKind && !hasSameMuscle) continue; // a truly isolated exercise — [] is correct
      expect(swapCandidates(ex, BUILT_IN).length, ex.id).toBeGreaterThan(0);
    }
  });

  it('returns an empty list only when no tier has anything to offer', () => {
    const isolated = fakeEx({ id: 'isolated-test-ex', group: 'nonexistent-group', muscles: ['nonexistent_muscle'] });
    expect(swapCandidates(isolated, [...BUILT_IN, isolated])).toEqual([]);
  });
});
