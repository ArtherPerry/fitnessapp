import { describe, expect, it } from 'vitest';
import { missingMyKeys } from './i18n';

describe('Burmese completeness (M1.9 #6)', () => {
  it('has a my value for every en key', () => {
    expect(missingMyKeys()).toEqual([]);
  });
});
