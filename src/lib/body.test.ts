import { describe, expect, it } from 'vitest';
import {
  asianWaistLimitCm, bmi, bmiCategory, bmr, bodyFatNavy, isWeightSteady, lossTarget, proteinTarget,
  sevenDayAverageKg, suggestActivity, tdee, waistToHeightRatio, weeklyChangeKg, weeklyWeightAverages, workoutKcal,
} from './body';
import type { Checkin, Session } from './types';

describe('bmi', () => {
  it('computes kg / (m*m)', () => {
    expect(bmi(80, 180)).toBeCloseTo(24.69, 1);
  });
  it('is null when either input is missing', () => {
    expect(bmi(null, 180)).toBeNull();
    expect(bmi(80, null)).toBeNull();
  });
});

describe('bmiCategory (Asian cut-offs)', () => {
  it('buckets the four ranges', () => {
    expect(bmiCategory(18.4)).toBe('under');
    expect(bmiCategory(18.5)).toBe('normal');
    expect(bmiCategory(22.9)).toBe('normal');
    expect(bmiCategory(23)).toBe('overweight');
    expect(bmiCategory(24.9)).toBe('overweight');
    expect(bmiCategory(25)).toBe('obese');
  });
  it('is null when bmi is missing', () => {
    expect(bmiCategory(null)).toBeNull();
  });
});

describe('bmr (Mifflin-St Jeor)', () => {
  it('male 80 kg 180 cm 30 y = 1780', () => {
    expect(bmr(80, 180, 30, 'male')).toBe(1780);
  });
  it('female subtracts 161 instead of adding 5', () => {
    // Same base (10*60 + 6.25*165 - 5*25 = 600 + 1031.25 - 125 = 1506.25)
    expect(bmr(60, 165, 25, 'female')).toBeCloseTo(1506.25 - 161, 5);
  });
  it('is null when any input is missing', () => {
    expect(bmr(null, 180, 30, 'male')).toBeNull();
    expect(bmr(80, null, 30, 'male')).toBeNull();
    expect(bmr(80, 180, null, 'male')).toBeNull();
    expect(bmr(80, 180, 30, null)).toBeNull();
  });
});

describe('tdee', () => {
  it('multiplies bmr by the activity factor', () => {
    expect(tdee(1780, 'light')).toBeCloseTo(1780 * 1.375, 5);
    expect(tdee(1780, 'moderate')).toBeCloseTo(1780 * 1.55, 5);
    expect(tdee(1780, 'active')).toBeCloseTo(1780 * 1.725, 5);
  });
  it('is null when bmr or activity is missing', () => {
    expect(tdee(null, 'light')).toBeNull();
    expect(tdee(1780, null)).toBeNull();
  });
});

describe('lossTarget', () => {
  it('rounds tdee - 500 to the nearest 50', () => {
    expect(lossTarget(2447.5, 'male')).toBe(1950);
  });
  it('never goes below the sex floor (1500 male / 1200 female)', () => {
    expect(lossTarget(1400, 'male')).toBe(1500);
    expect(lossTarget(1400, 'female')).toBe(1200);
  });
  it('is null when tdee or sex is missing', () => {
    expect(lossTarget(null, 'male')).toBeNull();
    expect(lossTarget(2000, null)).toBeNull();
  });
});

describe('workoutKcal', () => {
  it('uses MET 5.0 for circuit days, rounded to the nearest 10', () => {
    expect(workoutKcal(80, 1, 'circuit')).toBe(400);
  });
  it('uses MET 3.5 for straight-set days', () => {
    expect(workoutKcal(80, 1, 'straight')).toBe(280);
  });
  it('rounds to the nearest 10 for fractional hours', () => {
    expect(workoutKcal(70, 0.75, 'circuit')).toBe(260); // 5*70*0.75 = 262.5
  });
  it('is null when kg or hours is missing', () => {
    expect(workoutKcal(null, 1, 'circuit')).toBeNull();
    expect(workoutKcal(80, null, 'circuit')).toBeNull();
  });
});

describe('bodyFatNavy', () => {
  const male = { waistCm: 85, neckCm: 38, heightCm: 180, sex: 'male' as const };
  it('computes a plausible percentage for a male', () => {
    expect(bodyFatNavy(male)).toBeCloseTo(16.1, 0);
  });
  it('increases as the waist increases, all else equal', () => {
    const slim = bodyFatNavy(male)!;
    const wider = bodyFatNavy({ ...male, waistCm: 100 })!;
    expect(wider).toBeGreaterThan(slim);
  });
  it('is null when waist, neck or height is missing', () => {
    expect(bodyFatNavy({ waistCm: null, neckCm: 38, heightCm: 180, sex: 'male' })).toBeNull();
    expect(bodyFatNavy({ waistCm: 85, neckCm: null, heightCm: 180, sex: 'male' })).toBeNull();
    expect(bodyFatNavy({ waistCm: 85, neckCm: 38, heightCm: null, sex: 'male' })).toBeNull();
  });
  it('requires hips for a female, but not a male', () => {
    expect(bodyFatNavy({ waistCm: 75, neckCm: 32, heightCm: 165, sex: 'female', hipsCm: null })).toBeNull();
    expect(bodyFatNavy({ waistCm: 75, neckCm: 32, heightCm: 165, sex: 'female', hipsCm: 98 })).not.toBeNull();
    expect(bodyFatNavy(male)).not.toBeNull();
  });
});

describe('proteinTarget (ROADMAP M2.13 #5)', () => {
  it('rounds 1.6 g/kg to the nearest 5', () => {
    expect(proteinTarget(80)).toBe(130); // 1.6*80=128 -> /5=25.6 -> round 26 -> *5=130
    expect(proteinTarget(100)).toBe(160); // 1.6*100=160 exactly
  });
  it('caps at 180', () => {
    expect(proteinTarget(120)).toBe(180); // 1.6*120=192 -> would round to 190
    expect(proteinTarget(200)).toBe(180);
  });
  it('is null when kg is missing', () => {
    expect(proteinTarget(null)).toBeNull();
  });
});

describe('waistToHeightRatio (ROADMAP M2.13 #6)', () => {
  it('is waist / height', () => {
    expect(waistToHeightRatio(85, 170)).toBeCloseTo(0.5, 2);
    expect(waistToHeightRatio(80, 170)).toBeCloseTo(0.47, 2);
  });
  it('is null when waist or height is missing', () => {
    expect(waistToHeightRatio(null, 170)).toBeNull();
    expect(waistToHeightRatio(85, null)).toBeNull();
  });
});

describe('asianWaistLimitCm (ROADMAP M2.13 #6)', () => {
  it('is 90 cm for male and 80 cm for female', () => {
    expect(asianWaistLimitCm('male')).toBe(90);
    expect(asianWaistLimitCm('female')).toBe(80);
  });
  it('is null when sex is missing', () => {
    expect(asianWaistLimitCm(null)).toBeNull();
  });
});

describe('weight trend (ROADMAP M2.13 #4)', () => {
  const now = new Date(2026, 0, 28, 12).getTime();
  const daysAgo = (n: number) => { const d = new Date(now); d.setDate(d.getDate() - n); return d; };
  const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const checkin = (daysAgoN: number, weightKg: number | null): Checkin =>
    ({ id: `c${daysAgoN}`, updatedAt: 1, date: dateKey(daysAgo(daysAgoN)), weightKg, waist: null, hips: null, chest: null, arm: null, thigh: null, neck: null });

  describe('sevenDayAverageKg', () => {
    it('averages check-ins within the last 7 days', () => {
      expect(sevenDayAverageKg([checkin(0, 80), checkin(2, 79), checkin(5, 78)], now)).toBeCloseTo(79, 5);
    });
    it('excludes check-ins older than 7 days and ones with no weight', () => {
      expect(sevenDayAverageKg([checkin(0, 80), checkin(10, 60), checkin(3, null)], now)).toBe(80);
    });
    it('is null with no check-ins in range', () => {
      expect(sevenDayAverageKg([], now)).toBeNull();
      expect(sevenDayAverageKg([checkin(10, 80)], now)).toBeNull();
    });
  });

  describe('weeklyWeightAverages', () => {
    it('buckets into 7-day-ago windows, oldest first, nulls where there is no data', () => {
      const checkins = [checkin(1, 78), checkin(8, 79), checkin(22, 81)];
      expect(weeklyWeightAverages(checkins, 4, now)).toEqual([81, null, 79, 78]);
    });
    it('averages multiple check-ins in the same week', () => {
      const checkins = [checkin(0, 80), checkin(1, 78)];
      expect(weeklyWeightAverages(checkins, 1, now)).toEqual([79]);
    });
  });

  describe('weeklyChangeKg', () => {
    it('is the slope between the first and last known weeks', () => {
      expect(weeklyChangeKg([81, null, 79, 78])).toBeCloseTo(-1, 5);
    });
    it('is 0 for an unchanged weight', () => {
      expect(weeklyChangeKg([80, 80])).toBe(0);
    });
    it('is null with fewer than two known weeks', () => {
      expect(weeklyChangeKg([80])).toBeNull();
      expect(weeklyChangeKg([])).toBeNull();
      expect(weeklyChangeKg([null, null])).toBeNull();
    });
  });

  describe('isWeightSteady', () => {
    it('is true at exactly -0.1 kg/week or better (flat or gaining)', () => {
      expect(isWeightSteady(-0.1)).toBe(true);
      expect(isWeightSteady(0)).toBe(true);
      expect(isWeightSteady(0.2)).toBe(true);
    });
    it('is false when losing faster than -0.1 kg/week', () => {
      expect(isWeightSteady(-0.11)).toBe(false);
      expect(isWeightSteady(-1)).toBe(false);
    });
    it('is false when there is no trend to judge', () => {
      expect(isWeightSteady(null)).toBe(false);
    });
  });
});

describe('suggestActivity (ROADMAP M2.13 #2)', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const sessionsOnDistinctDays = (n: number, status: Session['status'] = 'done'): Session[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `s${i}`, updatedAt: now, dayId: 'd1', startedAt: now - i * DAY, endedAt: now - i * DAY + 1000, status,
    }));

  it('is light with no sessions', () => {
    expect(suggestActivity([], now)).toBe('light');
  });

  it('is light at ~2 days/week (8 over 28 days)', () => {
    expect(suggestActivity(sessionsOnDistinctDays(8), now)).toBe('light');
  });

  it('is moderate at ~4 days/week (16 over 28 days)', () => {
    expect(suggestActivity(sessionsOnDistinctDays(16), now)).toBe('moderate');
  });

  it('is active at ~6.5 days/week (26 over 28 days)', () => {
    expect(suggestActivity(sessionsOnDistinctDays(26), now)).toBe('active');
  });

  it('ignores sessions older than 28 days', () => {
    const old = Array.from({ length: 20 }, (_, i) => ({
      id: `o${i}`, updatedAt: now, dayId: 'd1', startedAt: now - (29 + i) * DAY, endedAt: now - (29 + i) * DAY + 1000, status: 'done' as const,
    }));
    expect(suggestActivity(old, now)).toBe('light');
  });

  it('ignores non-done sessions', () => {
    expect(suggestActivity(sessionsOnDistinctDays(16, 'partial'), now)).toBe('light');
    expect(suggestActivity(sessionsOnDistinctDays(16, 'active'), now)).toBe('light');
    expect(suggestActivity(sessionsOnDistinctDays(16, 'abandoned'), now)).toBe('light');
  });

  it('counts multiple sessions on the same day once', () => {
    const sameDay = Array.from({ length: 10 }, (_, i) => ({
      id: `d${i}`, updatedAt: now, dayId: 'd1', startedAt: now, endedAt: now + 1000, status: 'done' as const,
    }));
    expect(suggestActivity(sameDay, now)).toBe('light');
  });
});
