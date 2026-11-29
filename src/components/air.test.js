import { describe, it, expect } from 'vitest';
import { cigarettesPerHour, inBestWindow, roundOrDash, skyMode, upcomingHours } from './air.js';

const hour = (h, extra = {}) => ({
  time: `2026-11-29T${String(h).padStart(2, '0')}:00`,
  pm25c: 30,
  trapped: false,
  ...extra,
});

describe('skyMode', () => {
  it('is night before 06:00 and from 19:00, whatever the air', () => {
    expect(skyMode(hour(5))).toBe('night');
    expect(skyMode(hour(19))).toBe('night');
    expect(skyMode(hour(23, { pm25c: 300 }))).toBe('night');
  });
  it('follows air quality by day', () => {
    expect(skyMode(hour(12, { pm25c: 20 }))).toBe('clean');
    expect(skyMode(hour(12, { pm25c: 60 }))).toBe('hazy');
    expect(skyMode(hour(12, { pm25c: 120 }))).toBe('smog');
  });
  it('is smog whenever the air is trapped, even if PM2.5 is modest', () => {
    expect(skyMode(hour(12, { pm25c: 20, trapped: true }))).toBe('smog');
  });
  it('treats missing PM2.5 as clean', () => {
    expect(skyMode(hour(12, { pm25c: null }))).toBe('clean');
  });
});

describe('cigarettesPerHour', () => {
  it('converts one outdoor hour at the given PM2.5 into cigarettes for an adult', () => {
    const c = cigarettesPerHour(hour(12, { pm25c: 100 }));
    expect(c).toBeCloseTo((100 * 1.2) / 352, 6);
  });
  it('is null without PM2.5', () => {
    expect(cigarettesPerHour(hour(12, { pm25c: null }))).toBeNull();
  });
});

describe('forecast windows', () => {
  const snap = {
    nowIndex: 2,
    hours: Array.from({ length: 40 }, (_, i) => hour(i % 24)),
    best: { startIndex: 5, startHour: 3, endHour: 5 },
  };
  it('lists the next 24 hours starting now', () => {
    const up = upcomingHours(snap);
    expect(up).toHaveLength(24);
    expect(up[0]).toBe(snap.hours[2]);
  });
  it('knows which upcoming hours fall inside the best window', () => {
    expect([0, 2, 3, 4, 5].map((i) => inBestWindow(snap, i))).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
  });
  it('has no best window when none was found', () => {
    expect(inBestWindow({ ...snap, best: null }, 3)).toBe(false);
  });
});

describe('roundOrDash', () => {
  it('rounds and adds a suffix, or shows a dash for missing data', () => {
    expect(roundOrDash(44.6, '%')).toBe('45%');
    expect(roundOrDash(null, '%')).toBe('–');
    expect(roundOrDash(undefined)).toBe('–');
    expect(roundOrDash(0, ' km/h')).toBe('0 km/h');
  });
});
