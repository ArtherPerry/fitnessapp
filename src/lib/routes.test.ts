import { describe, expect, it } from 'vitest';
import { isPlayerRoute } from './routes';

describe('isPlayerRoute (M1.10 #2: hold the update toast off the Player screen)', () => {
  it('matches the Player route for any day id', () => {
    expect(isPlayerRoute('/workout/abc123')).toBe(true);
    expect(isPlayerRoute('/workout/xyz')).toBe(true);
  });
  it('does not match the Preview route — browsing a day is not "during a workout"', () => {
    expect(isPlayerRoute('/workout/abc123/preview')).toBe(false);
  });
  it('does not match any other route', () => {
    expect(isPlayerRoute('/')).toBe(false);
    expect(isPlayerRoute('/settings')).toBe(false);
    expect(isPlayerRoute('/guide/squat')).toBe(false);
    expect(isPlayerRoute('/workout')).toBe(false);
  });
});
