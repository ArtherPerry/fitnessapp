import { describe, expect, it } from 'vitest';
import { BUILT_IN } from './exercises';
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
