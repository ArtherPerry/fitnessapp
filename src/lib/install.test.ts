import { describe, expect, it } from 'vitest';
import { isIOSSafari } from './install';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IPAD_SAFARI = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/118.0.5993.69 Mobile/15E148 Safari/604.1';
const IPHONE_FIREFOX = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/118.0 Mobile/15E148 Safari/605.1.15';
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Mobile Safari/537.36';
const DESKTOP_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36';
const DESKTOP_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

describe('isIOSSafari (ROADMAP M2.13 #1)', () => {
  it('is true for Safari on iPhone or iPad', () => {
    expect(isIOSSafari(IPHONE_SAFARI)).toBe(true);
    expect(isIOSSafari(IPAD_SAFARI)).toBe(true);
  });
  it('is false for a non-Safari browser on iOS (still WebKit-based, UA includes "Safari")', () => {
    expect(isIOSSafari(IPHONE_CHROME)).toBe(false);
    expect(isIOSSafari(IPHONE_FIREFOX)).toBe(false);
  });
  it('is false on Android or desktop, Safari or not', () => {
    expect(isIOSSafari(ANDROID_CHROME)).toBe(false);
    expect(isIOSSafari(DESKTOP_CHROME)).toBe(false);
    expect(isIOSSafari(DESKTOP_SAFARI)).toBe(false);
  });
});
