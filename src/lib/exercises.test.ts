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

describe('swapCandidates (ROADMAP M2.14 #1)', () => {
  const byId = new Map(BUILT_IN.map((e) => [e.id, e]));

  it('prefers same group+kind when there are enough of them (lunges)', () => {
    const ex = byId.get('lunges')!;
    const result = swapCandidates(ex, BUILT_IN);
    expect(result).toHaveLength(5);
    for (const e of result) expect(e.group).toBe(ex.group);
    for (const e of result) expect(e.kind).toBe(ex.kind);
  });

  it('falls back to easier/harder when nothing shares group+kind (dumbbell-swing)', () => {
    const ex = byId.get('dumbbell-swing')!;
    expect(BUILT_IN.some((e) => e.id !== ex.id && e.group === ex.group && e.kind === ex.kind)).toBe(false);
    const result = swapCandidates(ex, BUILT_IN);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].id).toBe(ex.easier);
    expect(result[1].id).toBe(ex.harder);
  });

  it('falls back to easier/harder when nothing shares group+kind (burpees)', () => {
    const ex = byId.get('burpees')!;
    expect(BUILT_IN.some((e) => e.id !== ex.id && e.group === ex.group && e.kind === ex.kind)).toBe(false);
    const result = swapCandidates(ex, BUILT_IN);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].id).toBe(ex.easier);
  });

  it('tops up with same-primary-muscle matches (any kind) once group+kind and easier/harder are exhausted', () => {
    const ex = byId.get('burpees')!; // 1 easier, 0 harder -> needs muscle-match filler
    const result = swapCandidates(ex, BUILT_IN);
    const primary = ex.muscles[0];
    expect(result.length).toBeGreaterThan(1);
    for (const e of result.slice(1)) expect(e.muscles[0]).toBe(primary);
  });

  it('never includes the exercise itself or duplicates across tiers', () => {
    const ex = byId.get('dumbbell-swing')!;
    const result = swapCandidates(ex, BUILT_IN);
    expect(result.some((e) => e.id === ex.id)).toBe(false);
    expect(new Set(result.map((e) => e.id)).size).toBe(result.length);
  });

  it('returns an empty list only when no tier has anything to offer', () => {
    const isolated: Exercise = {
      ...byId.get('dumbbell-swing')!, id: 'isolated-test-ex', group: 'nonexistent-group', kind: 'reps',
      muscles: ['nonexistent_muscle'], muscles2: [], easier: null, harder: null,
    };
    expect(swapCandidates(isolated, [...BUILT_IN, isolated])).toEqual([]);
  });
});
