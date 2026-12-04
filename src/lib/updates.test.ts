import { describe, expect, it } from 'vitest';
import { shouldCheckOnVisibilityChange } from './updates';

describe('shouldCheckOnVisibilityChange (ROADMAP M2.16 #2)', () => {
  it('checks when the tab becomes visible and the device is online', () => {
    expect(shouldCheckOnVisibilityChange('visible', true)).toBe(true);
  });

  it('does not check while the tab is hidden', () => {
    expect(shouldCheckOnVisibilityChange('hidden', true)).toBe(false);
  });

  it('does not check while offline, even if visible', () => {
    expect(shouldCheckOnVisibilityChange('visible', false)).toBe(false);
  });
});
