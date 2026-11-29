import { describe, it, expect } from 'vitest';
import { classify, ventilationIndex, ventilationStrip, bestWindow } from './trap.js';

describe('trap', () => {
  it('VI = BLH × wind m/s', () => {
    expect(ventilationIndex(500, 18)).toBeCloseTo(2500, 6); // 18 km/h = 5 m/s
  });
  it('trapped needs VI<6000 and wind<10 km/h', () => {
    expect(classify(300, 5).trapped).toBe(true);
    expect(classify(300, 5).level).toBe('red');
    expect(classify(300, 12).trapped).toBe(false); // wind too high
    expect(classify(2000, 8).trapped).toBe(true); // VI 4444 <6000 and wind <10
    expect(classify(5000, 9.9).trapped).toBe(false); // VI 13750 ≥ 6000
  });
  it('level thresholds', () => {
    expect(classify(1000, 25).level).toBe('amber'); // VI 6944
    expect(classify(2000, 25).level).toBe('green'); // VI 13889
    expect(classify(3000, 12).trapped).toBe(false); // VI 10000, wind>=10
  });
  const mk = (h, blh, wind) => ({ time: `2026-11-28T${String(h).padStart(2, '0')}:00`, blh, wind });
  it('strip + best window picks highest mean VI in daytime', () => {
    const hours = [5, 6, 7, 8, 9, 10, 11, 12].map((h) =>
      mk(h, h === 11 || h === 12 ? 1800 : 200, h === 11 || h === 12 ? 20 : 3),
    );
    const strip = ventilationStrip(hours);
    expect(strip[0].trapped).toBe(true);
    const w = bestWindow(strip, { len: 2 });
    expect(w.startHour).toBe(11);
    expect(w.endHour).toBe(13);
    expect(w.anyTrapped).toBe(false);
  });
  it('ignores night hours and missing data', () => {
    const strip = ventilationStrip([
      mk(2, 3000, 30),
      mk(3, 3000, 30),
      mk(10, null, null),
      mk(11, 100, 2),
    ]);
    expect(bestWindow(strip, { len: 2 })).toBeNull();
  });
});
