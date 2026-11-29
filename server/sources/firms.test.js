import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  FIRMS_SOURCES,
  dedupeFires,
  fetchFires,
  newestFire,
  parseFirmsCsv,
  withinHours,
} from './firms.js';
import { failure, mockFetch } from '../testing/fixtures.js';

const VIIRS = `latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight
30.1000,75.2000,330.1,0.4,0.4,2026-11-28,0830,N20,VIIRS,n,2.0NRT,290.0,12.5,D
30.1001,75.2001,331.0,0.4,0.4,2026-11-28,1015,N21,VIIRS,h,2.0NRT,291.0,20.0,D
31.5000,76.0000,320.0,0.4,0.4,2026-11-28,0830,N20,VIIRS,l,2.0NRT,289.0,3.0,D
29.0000,74.0000,325.0,0.4,0.4,2026-11-28,0830,N20,VIIRS,n,2.0NRT,288.0,8.0,D`;

const MODIS = `latitude,longitude,brightness,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_t31,frp,daynight
30.0,75.0,330,1,1,2026-11-28,0830,Terra,MODIS,85,6.1NRT,295,15,D
30.5,75.5,320,1,1,2026-11-28,0830,Terra,MODIS,12,6.1NRT,290,4,D`;

afterEach(() => vi.unstubAllGlobals());

describe('parseFirmsCsv', () => {
  it('parses rows and drops low-confidence VIIRS detections', () => {
    const fires = parseFirmsCsv(VIIRS);
    expect(fires).toHaveLength(3);
    expect(fires[0]).toMatchObject({
      lat: 30.1,
      lon: 75.2,
      frp: 12.5,
      date: '2026-11-28',
      time: '0830',
    });
  });
  it('drops MODIS detections below 30% confidence', () => {
    expect(parseFirmsCsv(MODIS)).toHaveLength(1);
  });
  it('accepts a header-only response as "no fires"', () => {
    expect(parseFirmsCsv(VIIRS.split('\n')[0])).toEqual([]);
  });
  it('throws a readable error when the key or request is rejected', () => {
    expect(() => parseFirmsCsv('Invalid MAP_KEY.')).toThrow(/FIRMS/);
  });
});

describe('dedupeFires', () => {
  it('counts a fire seen by two satellites once, keeping the stronger detection', () => {
    const deduped = dedupeFires(parseFirmsCsv(VIIRS));
    expect(deduped).toHaveLength(2);
    expect(deduped.find((f) => Math.abs(f.lat - 30.1) < 0.01).frp).toBe(20);
  });
});

describe('time handling', () => {
  const now = Date.parse('2026-11-29T01:00:00Z');
  const fires = [
    { date: '2026-11-28', time: '1221' },
    { date: '2026-11-28', time: '0100' },
    { date: '2026-11-28', time: '0059' },
    { date: '2026-11-27', time: '2200' },
    { date: '2026-11-29', time: '0030' },
  ];
  it('keeps detections from the last 24 h (boundary included) and drops older ones', () => {
    expect(withinHours(fires, 24, now)).toHaveLength(3);
  });
  it('keeps detections that have no usable time', () => {
    expect(withinHours([{ lat: 1, lon: 1 }], 24, now)).toHaveLength(1);
  });
  it('reports the newest detection time', () => {
    expect(newestFire(fires)).toBe('2026-11-29T00:30Z');
    expect(newestFire([])).toBeNull();
    expect(newestFire([{ date: '2026-11-28', time: '30' }])).toBe('2026-11-28T00:30Z');
  });
});

describe('fetchFires', () => {
  const now = Date.parse('2026-11-29T01:00:00Z');

  it('does nothing without a key', async () => {
    expect(await fetchFires(30, 75, undefined)).toEqual({ status: 'no_key', fires: [] });
  });

  it('asks every feed for a 2-day box around the point and merges the results', async () => {
    const urls = [];
    mockFetch(async (url) => {
      urls.push(url);
      return { ok: true, text: async () => (url.includes('MODIS') ? MODIS : VIIRS) };
    });
    const result = await fetchFires(30, 75, 'KEY', { now });
    expect(urls).toHaveLength(FIRMS_SOURCES.length);
    expect(urls[0]).toMatch(/\/71\.000,26\.000,79\.000,34\.000\/2$/);
    expect(result.status).toBe('ok');
    expect(result.fires.length).toBeGreaterThan(0);
    expect(result.sources).toEqual(FIRMS_SOURCES);
  });

  it('reports a partial result when one feed fails', async () => {
    mockFetch(async (url) =>
      url.includes('NOAA21') ? failure(500) : { ok: true, text: async () => VIIRS },
    );
    const result = await fetchFires(30, 75, 'KEY', { now });
    expect(result.status).toMatch(/^partial \(2\/3 feeds\)/);
    expect(result.sources).not.toContain('VIIRS_NOAA21_NRT');
  });

  it('throws only when every feed fails', async () => {
    mockFetch(async () => failure(503));
    await expect(fetchFires(30, 75, 'KEY', { now })).rejects.toThrow(/503/);
  });
});
