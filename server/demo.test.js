import { describe, it, expect } from 'vitest';
import { demoSnapshot } from './demo.js';
import { planMember } from './planner.js';

describe('demo scenario', () => {
  const s = demoSnapshot();
  it('is marked demo and has a full week of hours', () => {
    expect(s.meta.demo).toBe(true);
    expect(s.hours.length).toBe(168);
    expect(s.hours[s.nowIndex].pm25c).toBeGreaterThan(0);
  });
  it('shows trapped smog at night, ventilation in the afternoon and upwind smoke', () => {
    expect(s.hours.slice(s.nowIndex, s.nowIndex + 24).some((h) => h.trapped)).toBe(true);
    expect(s.best.startHour).toBeGreaterThanOrEqual(12);
    expect(s.smoke.count).toBeGreaterThan(0);
    expect(s.smoke.atLeast).toBe(true);
  });
  it("moving a child's walk to the clean window saves dose", () => {
    const p = planMember(
      { id: 'a', name: 'A', age: 8, activity: 'moderate', startHour: 7, durationH: 2 },
      s,
    );
    expect(p.doseSavedUg).toBeGreaterThan(0);
  });
});

describe('demo hour override', () => {
  it('can pin the clock to a daytime hour', () => {
    const d = demoSnapshot(28.61, 77.21, 15);
    expect(Number(d.hours[d.nowIndex].time.slice(11, 13))).toBe(15);
    expect(d.hours[d.nowIndex].pm25c).toBeLessThan(120);
  });
});
