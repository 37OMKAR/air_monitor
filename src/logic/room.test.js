import { describe, it, expect } from 'vitest';
import { indoorOutdoorRatio, timeToCleanHours, roomEstimate } from './room.js';

describe('room', () => {
  it('I/O = 0.9a/(a+0.3+CADR/V)', () => {
    expect(indoorOutdoorRatio({ ach: 0.5, cadr: 0, volume: 30 })).toBeCloseTo(0.45 / 0.8, 9);
    expect(indoorOutdoorRatio({ ach: 0.5, cadr: 150, volume: 30 })).toBeCloseTo(0.45 / 5.8, 9);
  });
  it('time to clean = 3/(a+0.3+CADR/V) h', () => {
    expect(timeToCleanHours({ ach: 0.5, cadr: 0, volume: 30 })).toBeCloseTo(3.75, 9);
    expect(timeToCleanHours({ ach: 0.5, cadr: 150, volume: 30 })).toBeCloseTo(3 / 5.8, 9);
  });
  it('a purifier lowers I/O and time', () => {
    const a = roomEstimate({ ach: 0.6, volume: 40, outdoorPm25: 200 });
    const b = roomEstimate({ ach: 0.6, cadr: 200, volume: 40, outdoorPm25: 200 });
    expect(b.indoorPm25).toBeLessThan(a.indoorPm25);
    expect(b.timeToCleanHours).toBeLessThan(a.timeToCleanHours);
  });
  it('validates input', () => {
    expect(() => roomEstimate({ ach: 0.5, volume: 0 })).toThrow();
    expect(() => roomEstimate({ ach: -1, volume: 10 })).toThrow();
  });
});
