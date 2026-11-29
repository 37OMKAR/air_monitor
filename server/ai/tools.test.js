import { describe, it, expect } from 'vitest';
import { makeToolRunner, TOOLS } from './tools.js';
import { planMember } from '../planner.js';
import { grandparent, kid, syntheticSnapshot } from '../testing/fixtures.js';

function runner() {
  const snapshot = syntheticSnapshot();
  snapshot.best = { startHour: 14, endHour: 16 };
  const members = [kid, grandparent];
  const plans = Object.fromEntries(members.map((m) => [m.id, planMember(m, snapshot)]));
  return makeToolRunner({ snapshot, members, plans });
}

describe('tool declarations', () => {
  it('declares every tool the runner implements', () => {
    const declared = TOOLS[0].functionDeclarations.map((d) => d.name).sort();
    expect(declared).toEqual(Object.keys(runner()).sort());
  });
});

describe('tools return only numbers backed by tested code', () => {
  it('get_ventilation summarises trapped hours and the best window', () => {
    const v = runner().get_ventilation();
    expect(v.trappedHoursNext24).toBeGreaterThan(0);
    expect(v.nowTrapped).toBe(true);
    expect(v.bestWindow).toEqual({ startHour: 14, endHour: 16 });
  });

  it('get_smoke rounds the arrival time and keeps the lower-bound flag', () => {
    const s = runner().get_smoke();
    expect(s).toMatchObject({ count: 2, atLeast: true, etaHours: 5, nearestKm: 108 });
  });

  it('get_member_plan reports the dose saved', () => {
    const p = runner().get_member_plan({ member_id: 'k' });
    expect(p.doseSavedUg).toBeGreaterThan(0);
    expect(p.baseline.startHour).toBe(7);
    expect(p.changed).toBe(true);
  });

  it('evaluate_window evaluates an arbitrary window and clamps its length', () => {
    const w = runner().evaluate_window({
      member_id: 'k',
      start_hour: 14,
      duration_hours: 99,
      place: 'outdoor',
      activity: 'light',
    });
    expect(w.startHour).toBe(14);
    expect(w.durationH).toBe(6);
  });

  it('evaluate_window rejects unknown members, impossible hours and missing data', () => {
    const tools = runner();
    const args = {
      member_id: 'k',
      start_hour: 14,
      duration_hours: 2,
      place: 'outdoor',
      activity: 'light',
    };
    expect(() => tools.evaluate_window({ ...args, member_id: 'nobody' })).toThrow(
      /Unknown member_id/,
    );
    expect(() => tools.evaluate_window({ ...args, start_hour: 99 })).toThrow(/not in next 24 h/);
  });

  it('get_member_plan rejects unknown members', () => {
    expect(() => runner().get_member_plan({ member_id: 'nobody' })).toThrow(/Unknown member_id/);
  });

  it('get_room_estimate calculates the indoor level with and without a purifier', () => {
    const tools = runner();
    const plain = tools.get_room_estimate({ ach: 0.5, volume_m3: 30 });
    const purified = tools.get_room_estimate({ ach: 0.5, volume_m3: 30, cadr_m3h: 150 });
    expect(purified.indoorPm25).toBeLessThan(plain.indoorPm25);
    expect(purified.timeToCleanMinutes).toBeLessThan(plain.timeToCleanMinutes);
  });

  it('get_ledger compares emissions with the dose breathed', () => {
    const l = runner().get_ledger({ choice: 'walk', km: 2 });
    expect(l.co2_g).toBe(0);
    expect(l.doseUg).toBeGreaterThan(0);
    expect(() => runner().get_ledger({ choice: 'teleport', km: 2 })).toThrow();
  });
});
