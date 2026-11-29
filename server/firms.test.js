import { describe, it, expect } from 'vitest';
import { parseFirmsCsv, dedupeFires } from './data.js';

const CSV = `latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight
30.1000,75.2000,330.1,0.4,0.4,2026-11-28,0830,N20,VIIRS,n,2.0NRT,290.0,12.5,D
30.1001,75.2001,331.0,0.4,0.4,2026-11-28,1015,N21,VIIRS,h,2.0NRT,291.0,20.0,D
31.5000,76.0000,320.0,0.4,0.4,2026-11-28,0830,N20,VIIRS,l,2.0NRT,289.0,3.0,D
29.0000,74.0000,325.0,0.4,0.4,2026-11-28,0830,N20,VIIRS,n,2.0NRT,288.0,8.0,D`;

describe('FIRMS parsing', () => {
  it('parses rows and drops low-confidence detections', () => {
    const f = parseFirmsCsv(CSV);
    expect(f.length).toBe(3);
    expect(f.every((x) => x.confidence !== 'l')).toBe(true);
    expect(f[0]).toMatchObject({ lat: 30.1, lon: 75.2, frp: 12.5 });
  });
  it('throws a readable error when the key or request is rejected', () => {
    expect(() => parseFirmsCsv('Invalid MAP_KEY.')).toThrow(/FIRMS/);
  });
  it('counts a fire seen by two satellites once, keeping the stronger detection', () => {
    const d = dedupeFires(parseFirmsCsv(CSV));
    expect(d.length).toBe(2);
    expect(d.find((x) => Math.abs(x.lat - 30.1) < 0.01).frp).toBe(20);
  });
});
