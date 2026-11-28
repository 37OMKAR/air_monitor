import { describe, it, expect } from 'vitest';
import { allowedFromTools, unverifiedNumbers, normalizeDigits } from './guard.js';

describe('number guard', () => {
  const allowed = allowedFromTools([{ doseUg: 412.34, cigarettes: 1.17, startHour: 15, hours: [{ pm25: 88 }] }]);
  it('accepts tool numbers incl. rounding and 12h clock', () => {
    expect(unverifiedNumbers('About 1.2 cigarettes, go at 3 pm when PM2.5 is 88', allowed)).toEqual([]);
    expect(unverifiedNumbers('dose 412', allowed)).toEqual([]);
  });
  it('flags invented numbers', () => {
    expect(unverifiedNumbers('Cuts risk by 40%', allowed)).toEqual(['40']);
  });
  it('reads Devanagari and Gurmukhi digits', () => {
    expect(normalizeDigits('८८ और ੧੫')).toBe('88 और 15');
    expect(unverifiedNumbers('पीएम ८८ और ७', allowed)).toEqual(['7']);
    expect(unverifiedNumbers('PM2.5 and PM10 and NO2 are names, not claims', allowed)).toEqual([]);
  });
});
