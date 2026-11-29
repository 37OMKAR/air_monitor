import { describe, it, expect } from 'vitest';
import {
  doseOf,
  cigarettesFromDose,
  cigaretteDoseUg,
  breathingRate,
  ageGroup,
  doseSaved,
} from './dose.js';

describe('dose', () => {
  it('cigarette = 22 µg/m³ × 16 m³ = 352 µg', () => {
    expect(cigaretteDoseUg()).toBe(352);
    expect(cigarettesFromDose(352)).toBe(1);
    expect(cigarettesFromDose(704)).toBe(2);
  });
  it('maps ages to groups', () => {
    expect(ageGroup(1)).toBe('infant');
    expect(ageGroup(8)).toBe('child');
    expect(ageGroup(35)).toBe('adult');
    expect(ageGroup(70)).toBe('senior');
  });
  it('Σ C × F × BR × hours', () => {
    const br = breathingRate('light', 35); // 1.2
    const { dose } = doseOf(
      [
        { conc: 100, place: 'outdoor', activity: 'light', hours: 2 },
        { conc: 100, place: 'indoor_closed', activity: 'rest', hours: 1 },
      ],
      35,
    );
    expect(dose).toBeCloseTo(100 * 1 * br * 2 + 100 * 0.5 * 0.5 * 1, 6);
  });
  it('children inhale less volume per hour than adults at the same activity', () => {
    expect(breathingRate('moderate', 8)).toBeLessThan(breathingRate('moderate', 30));
  });
  it('rejects bad input', () => {
    expect(() => doseOf([{ conc: -1, place: 'outdoor', activity: 'rest' }], 30)).toThrow();
    expect(() => doseOf([{ conc: 10, place: 'moon', activity: 'rest' }], 30)).toThrow();
    expect(() => doseOf([{ conc: 10, place: 'outdoor', activity: 'flying' }], 30)).toThrow();
  });
  it('dose saved', () => {
    const s = doseSaved(704, 352);
    expect(s.doseSavedUg).toBe(352);
    expect(s.cigarettesSaved).toBe(1);
  });
});
