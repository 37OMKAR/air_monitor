import { describe, it, expect } from 'vitest';
import { planMember, ruleTips, windowDose } from './planner.js';
import { grandparent, kid, syntheticSnapshot } from './testing/fixtures.js';

describe('windowDose', () => {
  it('computes dose, cigarettes, mean PM2.5 and the hour range of a window', () => {
    const w = windowDose(kid, syntheticSnapshot(), { index: 7 });
    expect(w.startHour).toBe(7);
    expect(w.endHour).toBe(9);
    expect(w.meanPm25).toBe(220);
    expect(w.anyTrapped).toBe(true);
    expect(w.cigarettes).toBeCloseTo(w.doseUg / 352, 9);
  });

  it('breathes less indoors with a purifier than outdoors, for the same hours', () => {
    const snap = syntheticSnapshot();
    const outdoor = windowDose(kid, snap, { index: 7 });
    const indoor = windowDose(kid, snap, { index: 7, place: 'indoor_purifier', activity: 'light' });
    expect(indoor.doseUg).toBeLessThan(outdoor.doseUg);
  });

  it('returns null when the window runs past the data or an hour has no PM2.5', () => {
    const snap = syntheticSnapshot();
    expect(windowDose(kid, snap, { index: snap.hours.length - 1 })).toBeNull();
    snap.hours[8].pm25c = null;
    expect(windowDose(kid, snap, { index: 7 })).toBeNull();
  });

  it('wraps the end hour past midnight', () => {
    const w = windowDose({ ...kid, durationH: 3 }, syntheticSnapshot(), { index: 22 });
    expect(w.endHour).toBe(1);
  });
});

describe('planMember', () => {
  it('moves the outdoor window to the clean afternoon and saves dose', () => {
    const plan = planMember(kid, syntheticSnapshot());
    expect(plan.baseline.startHour).toBe(7);
    expect(plan.recommended.startHour).toBeGreaterThanOrEqual(12);
    expect(plan.recommended.startHour).toBeLessThanOrEqual(16);
    expect(plan.doseSavedUg).toBeGreaterThan(0);
    expect(plan.cigarettesSaved).toBeCloseTo(plan.doseSavedUg / 352, 9);
    expect(plan.changed).toBe(true);
    expect(plan.indoorSaved.doseSavedUg).toBeGreaterThan(0);
  });

  it('keeps children and older adults inside 06:00-19:00', () => {
    const child = planMember(kid, syntheticSnapshot());
    expect(child.recommended.startHour + kid.durationH).toBeLessThanOrEqual(20);
    const elder = planMember(grandparent, syntheticSnapshot());
    expect(elder.recommended.startHour).toBeGreaterThanOrEqual(6);
  });

  it('says nothing changes when the usual time is already the cleanest', () => {
    const plan = planMember({ ...kid, startHour: 14, durationH: 2 }, syntheticSnapshot());
    expect(plan.changed).toBe(false);
    expect(plan.doseSavedUg).toBe(0);
  });

  it('copes with a usual hour that never comes round (no baseline)', () => {
    const snap = syntheticSnapshot();
    snap.hours = snap.hours.slice(0, 5); // only 00:00-04:00 left
    const plan = planMember(kid, snap);
    expect(plan.baseline).toBeNull();
    expect(plan.indoorSaved).toBeNull();
    expect(plan.doseSavedUg).toBe(0);
  });
});

describe('ruleTips', () => {
  it('suggests the better time, indoor protection and smoke warning', () => {
    const snap = syntheticSnapshot();
    const tips = ruleTips(planMember(kid, snap), snap);
    expect(tips[0].text).toMatch(/Go out at 1\d:00 instead of 07:00/);
    expect(tips.some((t) => /purifier/.test(t.text))).toBe(true);
    expect(tips.some((t) => /smoke may arrive in about 5 hours/.test(t.text))).toBe(true);
    expect(tips.every((t) => t.physics)).toBe(true);
    expect(tips.length).toBeLessThanOrEqual(3);
  });

  it('praises the usual time when it is already cleanest', () => {
    const snap = syntheticSnapshot();
    snap.smoke = { count: 0 };
    const tips = ruleTips(planMember({ ...kid, startHour: 14 }, snap), snap);
    expect(tips[0].text).toMatch(/already the cleanest slot/);
  });

  it('uses the singular for one hour', () => {
    const snap = syntheticSnapshot();
    snap.smoke = { label: 'At least 3 fires upwind within 400 km', count: 3, etaHours: 1.2 };
    const tips = ruleTips(planMember(kid, snap), snap);
    expect(tips.find((t) => /smoke may arrive/.test(t.text)).text).toMatch(/about 1 hour\./);
  });

  it('gives no tips when there is no plan and no smoke', () => {
    expect(ruleTips({ baseline: null, recommended: null }, { smoke: { count: 0 } })).toEqual([]);
  });
});
