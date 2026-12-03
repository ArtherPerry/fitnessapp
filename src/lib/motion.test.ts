import { describe, expect, it } from 'vitest';
import { easeOutCubic } from './motion';

describe('easeOutCubic', () => {
  it('starts at 0 and ends at 1', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
  });
  it('is past the halfway point at t=0.5 (fast start, slowing into the finish)', () => {
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
  it('is monotonically increasing', () => {
    expect(easeOutCubic(0.25)).toBeLessThan(easeOutCubic(0.5));
    expect(easeOutCubic(0.5)).toBeLessThan(easeOutCubic(0.75));
  });
});
