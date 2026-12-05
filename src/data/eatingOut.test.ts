import { describe, expect, it } from 'vitest';
import { EATING_OUT } from './eatingOut';

const BANNED = ['bad food', 'junk food', 'unhealthy', 'avoid eating'];

describe('EATING_OUT (ROADMAP M2.17 #7)', () => {
  it('has exactly the 5 named cards', () => {
    expect(EATING_OUT.map((c) => c.id).sort()).toEqual(['curry-rice', 'drinks', 'noodle-shop', 'street-snacks', 'tea-shop']);
  });

  it('has unique ids', () => {
    expect(new Set(EATING_OUT.map((c) => c.id)).size).toBe(EATING_OUT.length);
  });

  it('has English and Burmese text for title, swap and portionTip on every card', () => {
    for (const card of EATING_OUT) {
      for (const field of ['title', 'swap', 'portionTip'] as const) {
        expect(card[field].en, `${card.id}.${field}.en`).toBeTruthy();
        expect(card[field].my, `${card.id}.${field}.my`).toBeTruthy();
      }
    }
  });

  it('never labels a food as "bad" or tells the user to avoid it outright', () => {
    for (const card of EATING_OUT) {
      const text = `${card.title.en} ${card.swap.en} ${card.portionTip.en}`.toLowerCase();
      for (const phrase of BANNED) expect(text, `${card.id}: "${phrase}"`).not.toContain(phrase);
    }
  });
});
