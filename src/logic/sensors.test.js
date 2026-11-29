import { describe, it, expect } from 'vitest';
import {
  modeFromSpeed,
  detectSteps,
  cadencePerMin,
  activityFromCadence,
  placeFromMode,
} from './sensors.js';

const walk = (hz, seconds, hzSample = 50) => {
  const s = [];
  for (let i = 0; i < seconds * hzSample; i++) {
    const t = (i / hzSample) * 1000;
    s.push({ t, mag: 9.81 + 3 * Math.sin(2 * Math.PI * hz * (t / 1000)) });
  }
  return s;
};
describe('sensors', () => {
  it('speed → mode', () => {
    expect(modeFromSpeed(0.1)).toBe('still');
    expect(modeFromSpeed(1.4)).toBe('walking');
    expect(modeFromSpeed(4)).toBe('cycling');
    expect(modeFromSpeed(15)).toBe('vehicle');
    expect(modeFromSpeed(null)).toBe('unknown');
    expect(placeFromMode('vehicle')).toBe('vehicle_open');
  });
  it('detects ~2 steps/s walking as ~120 spm', () => {
    const spm = cadencePerMin(walk(2, 10));
    expect(spm).toBeGreaterThan(105);
    expect(spm).toBeLessThan(135);
    expect(activityFromCadence(spm)).toBe('moderate');
  });
  it('flat signal has no steps', () => {
    const flat = [...Array(200)].map((_, i) => ({ t: i * 20, mag: 9.81 }));
    expect(detectSteps(flat).length).toBe(0);
    expect(activityFromCadence(0)).toBe('rest');
  });
  it('activity bands', () => {
    expect(activityFromCadence(60)).toBe('light');
    expect(activityFromCadence(150)).toBe('heavy');
  });
});
