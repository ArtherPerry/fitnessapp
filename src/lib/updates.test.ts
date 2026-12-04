import { describe, expect, it } from 'vitest';
import { shouldCheckOnVisibilityChange, shouldShowUpdateBanner } from './updates';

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

describe('shouldShowUpdateBanner (ROADMAP M2.16 #3)', () => {
  it('shows once a new version is ready, outside the Player route', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/', later: false })).toBe(true);
  });

  it('stays hidden until a new version is actually ready', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: false, pathname: '/', later: false })).toBe(false);
  });

  it('is held while mid-workout (gym day or routine), even if ready', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/workout/d1', later: false })).toBe(false);
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/routine/home-a', later: false })).toBe(false);
  });

  it('reappears once the workout route is left behind, ready and not dismissed', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/workout/d1/preview', later: false })).toBe(true);
  });

  it('stays hidden after "Later", even outside the Player route', () => {
    expect(shouldShowUpdateBanner({ needsRefresh: true, pathname: '/', later: true })).toBe(false);
  });
});
