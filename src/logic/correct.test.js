import { describe, it, expect } from 'vitest';
import { median, biasRatio, applyCorrection, pairSeries } from './correct.js';

describe('correct', () => {
  it('median odd/even', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 10])).toBe(2.5);
  });
  it('r = median(station/CAMS), robust to outliers', () => {
    const pairs = [...Array(10)].map(() => ({ station: 200, cams: 100 }));
    pairs.push({ station: 5000, cams: 10 });
    const b = biasRatio(pairs);
    expect(b.r).toBe(2);
    expect(b.ok).toBe(true);
  });
  it('falls back to r=1 with few pairs; drops non-positive', () => {
    expect(biasRatio([{ station: 10, cams: 5 }]).r).toBe(1);
    const b = biasRatio([...Array(8)].map(() => ({ station: 10, cams: 0 })));
    expect(b.ok).toBe(false);
  });
  it('clamps absurd ratios', () => {
    const b = biasRatio([...Array(8)].map(() => ({ station: 1000, cams: 1 })));
    expect(b.r).toBe(4);
  });
  it('applies correction and keeps nulls', () => {
    expect(applyCorrection([10, null, 20], 1.5)).toEqual([15, null, 30]);
  });
  it('pairs only the last 48 h up to now', () => {
    const cams = {},
      st = {};
    for (let i = 0; i < 100; i++) {
      const k = `2026-11-${String(10 + Math.floor(i / 24)).padStart(2, '0')}T${String(i % 24).padStart(2, '0')}`;
      cams[k] = 10;
      st[k] = 20;
    }
    const keys = Object.keys(cams).sort();
    const now = keys[80];
    const p = pairSeries(st, cams, now, 48);
    expect(p.length).toBe(48);
    expect(p.at(-1).key).toBe(now);
  });
});
