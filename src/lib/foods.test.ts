import { describe, expect, it } from 'vitest';
import { foodsByCategory, matchRank, rankFoods } from './foods';
import type { Food } from '../data/foods';

const food = (over: Partial<Food> = {}): Food => ({
  id: 'x', category: 'rice-curry', name: { en: 'Rice (white), bowl', my: 'ထမင်းဖြူ' }, serving: { en: 'bowl', my: 'ပုဂံ' },
  grams: 200, kcal: 260, protein: 5, carbs: 57, fat: 0, source: 'test', ...over,
});

describe('matchRank (ROADMAP M2.18 #1)', () => {
  it('ranks a starts-with match 0', () => { expect(matchRank('Rice (white), bowl', 'rice')).toBe(0); });
  it('ranks a word-start match (not at position 0) 1', () => { expect(matchRank('Fried rice', 'rice')).toBe(1); });
  it('ranks a mid-word contains match 2', () => { expect(matchRank('Price list', 'rice')).toBe(2); });
  it('is null for no match at all', () => { expect(matchRank('Banana', 'rice')).toBeNull(); });
  it('is case-insensitive', () => { expect(matchRank('RICE PORRIDGE', 'rice')).toBe(0); });
  it('is null for an empty query', () => { expect(matchRank('Rice', '')).toBeNull(); });
});

describe('foodsByCategory (ROADMAP M2.18 #2)', () => {
  it('returns only foods in the given category, alphabetically by English name', () => {
    const noodles = food({ id: 'n', category: 'noodles', name: { en: 'Noodles', my: '' } });
    const rice = food({ id: 'r', category: 'rice-curry', name: { en: 'Rice', my: '' } });
    const apple = food({ id: 'a', category: 'rice-curry', name: { en: 'Apple curry', my: '' } });
    expect(foodsByCategory([noodles, rice, apple], 'rice-curry').map((f) => f.id)).toEqual(['a', 'r']);
  });

  it('is empty when nothing is in that category', () => {
    expect(foodsByCategory([food({ category: 'fruit' })], 'drinks')).toEqual([]);
  });
});

describe('rankFoods (ROADMAP M2.18 #1 — fixes the Foods tab using the exercise search string / bad ranking)', () => {
  it('ranks a starts-with match above a contains-only match', () => {
    const startsWith = food({ id: 'a', name: { en: 'Rice (white), bowl', my: 'ထမင်းဖြူ' } });
    const contains = food({ id: 'b', name: { en: 'Fried rice', my: 'ထမင်းကြော်' } });
    expect(rankFoods([contains, startsWith], 'rice').map((f) => f.id)).toEqual(['a', 'b']);
  });

  it('ranks a word-start match above a mid-word contains match', () => {
    const wordStart = food({ id: 'a', name: { en: 'Fried rice', my: 'တစ်ခု' } });
    const midWord = food({ id: 'b', name: { en: 'Caprice salad', my: 'နှစ်ခု' } });
    expect(rankFoods([midWord, wordStart], 'rice').map((f) => f.id)).toEqual(['a', 'b']);
  });

  it('matches the Burmese name as well as the English one', () => {
    const f = food({ id: 'a', name: { en: 'Boiled egg', my: 'ကြက်ဥပြုတ်' } });
    expect(rankFoods([f], 'ကြက်ဥ').map((x) => x.id)).toEqual(['a']);
  });

  it('excludes foods that match neither name', () => {
    const f = food({ id: 'a', name: { en: 'Banana', my: 'ငှက်ပျောသီး' } });
    expect(rankFoods([f], 'rice')).toEqual([]);
  });

  it('is empty for an empty or blank query', () => {
    expect(rankFoods([food()], '')).toEqual([]);
    expect(rankFoods([food()], '   ')).toEqual([]);
  });

  it('breaks ties within the same rank alphabetically by English name', () => {
    const b = food({ id: 'b', name: { en: 'Rice noodles', my: '' } });
    const a = food({ id: 'a', name: { en: 'Rice porridge', my: '' } });
    expect(rankFoods([b, a], 'rice').map((f) => f.id)).toEqual(['b', 'a']);
  });
});
