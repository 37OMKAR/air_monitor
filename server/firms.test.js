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

describe('FIRMS freshness and MODIS', () => {
  it('handles MODIS numeric confidence (drops < 30)', async () => {
    const { parseFirmsCsv: p } = await import('./data.js');
    const csv = `latitude,longitude,brightness,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_t31,frp,daynight
30.0,75.0,330,1,1,2026-11-28,0830,Terra,MODIS,85,6.1NRT,295,15,D
30.5,75.5,320,1,1,2026-11-28,0830,Terra,MODIS,12,6.1NRT,290,4,D`;
    expect(p(csv).length).toBe(1);
  });
  it('reports the newest detection time', async () => {
    const { newestFire } = await import('./data.js');
    expect(
      newestFire([
        { date: '2026-11-28', time: '0830' },
        { date: '2026-11-29', time: '0105' },
      ]),
    ).toBe('2026-11-29T01:05Z');
    expect(newestFire([])).toBeNull();
  });
});

describe('last-24-hours window', () => {
  it('keeps detections from the last 24 h and drops older ones (UTC)', async () => {
    const { withinHours } = await import('./data.js');
    const now = Date.parse('2026-11-29T01:00:00Z');
    const fires = [
      { date: '2026-11-28', time: '1221' }, // 12.7 h ago: keep
      { date: '2026-11-28', time: '0100' }, // 24 h ago: keep (boundary)
      { date: '2026-11-28', time: '0059' }, // 24 h + 1 min ago: drop
      { date: '2026-11-27', time: '2200' }, // drop
      { date: '2026-11-29', time: '0030' }, // 30 min ago: keep
    ];
    expect(withinHours(fires, 24, now).length).toBe(3);
  });
});

describe('OpenAQ hourly rows', () => {
  it('maps hourly results to UTC hour keys and drops negatives/nulls', async () => {
    const { rowsFromOpenAq } = await import('./data.js');
    const rows = rowsFromOpenAq([
      { value: 120, period: { datetimeFrom: { utc: '2026-11-29T05:00:00Z' } } },
      { value: -999, period: { datetimeFrom: { utc: '2026-11-29T06:00:00Z' } } },
      { value: null, period: { datetimeFrom: { utc: '2026-11-29T07:00:00Z' } } },
      { value: 88, period: { datetimeTo: { utc: '2026-11-29T09:00:00Z' } } },
    ]);
    expect(rows).toEqual({ '2026-11-29T05': 120, '2026-11-29T09': 88 });
    expect(rowsFromOpenAq()).toEqual({});
  });
});
