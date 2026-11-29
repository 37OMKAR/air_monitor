import { describe, it, expect } from 'vitest';
import { smokeRisk, bearingDeg, haversineKm, angleDiff, destination } from './smoke.js';

const lat = 30.9,
  lon = 75.85; // Ludhiana
describe('smoke', () => {
  it('distance and bearing sanity', () => {
    expect(haversineKm(0, 0, 0, 1)).toBeCloseTo(111.19, 1);
    expect(bearingDeg(0, 0, 1, 0)).toBeCloseTo(0, 3);
    expect(bearingDeg(0, 0, 0, 1)).toBeCloseTo(90, 3);
    expect(angleDiff(350, 10)).toBe(20);
  });
  it('destination round-trips', () => {
    const [la, lo] = destination(lat, lon, 315, 200);
    expect(haversineKm(lat, lon, la, lo)).toBeCloseTo(200, 0);
    expect(bearingDeg(lat, lon, la, lo)).toBeCloseTo(315, 0);
  });
  it('counts only fires inside ±30° and ≤400 km, with ETA', () => {
    const [aLa, aLo] = destination(lat, lon, 315, 100); // in sector
    const [bLa, bLo] = destination(lat, lon, 335, 300); // in sector (20° off)
    const [cLa, cLo] = destination(lat, lon, 315, 450); // too far
    const [dLa, dLo] = destination(lat, lon, 45, 100); // wrong direction
    const fires = [
      { lat: aLa, lon: aLo },
      { lat: bLa, lon: bLo },
      { lat: cLa, lon: cLo },
      { lat: dLa, lon: dLo },
    ];
    const r = smokeRisk({ lat, lon, fires, upwindDeg: 315, wind850Kmh: 20 });
    expect(r.count).toBe(2);
    expect(r.atLeast).toBe(true);
    expect(r.label).toMatch(/^At least 2 fires/);
    expect(r.nearest.distKm).toBeCloseTo(100, 0);
    expect(r.etaHours).toBeCloseTo(5, 0);
  });
  it('zero fires and calm winds', () => {
    expect(smokeRisk({ lat, lon, fires: [], upwindDeg: 0, wind850Kmh: 10 }).count).toBe(0);
    const [aLa, aLo] = destination(lat, lon, 0, 50);
    expect(
      smokeRisk({ lat, lon, fires: [{ lat: aLa, lon: aLo }], upwindDeg: 0, wind850Kmh: 0.2 })
        .etaHours,
    ).toBeNull();
  });
  it('handles missing wind', () => {
    expect(smokeRisk({ lat, lon, fires: [], upwindDeg: null, wind850Kmh: null }).available).toBe(
      false,
    );
  });
});
