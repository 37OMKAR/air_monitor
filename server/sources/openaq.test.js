import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchStation, rowsFromOpenAq } from './openaq.js';
import { failure, jsonResponse, mockFetch } from '../testing/fixtures.js';

afterEach(() => vi.unstubAllGlobals());

const hourly = (count, start = 0) =>
  Array.from({ length: count }, (_, i) => ({
    value: 50 + i,
    period: { datetimeFrom: { utc: `2026-11-29T${String(start + i).padStart(2, '0')}:00:00Z` } },
  }));

const location = (name, lat, lon, sensorId) => ({
  name,
  coordinates: { latitude: lat, longitude: lon },
  sensors: [{ id: sensorId, parameter: { id: 2, name: 'pm25' } }],
});

describe('rowsFromOpenAq', () => {
  it('maps hourly results to UTC hour keys and drops negatives and nulls', () => {
    const rows = rowsFromOpenAq([
      { value: 120, period: { datetimeFrom: { utc: '2026-11-29T05:00:00Z' } } },
      { value: -999, period: { datetimeFrom: { utc: '2026-11-29T06:00:00Z' } } },
      { value: null, period: { datetimeFrom: { utc: '2026-11-29T07:00:00Z' } } },
      { value: 88, period: { datetimeTo: { utc: '2026-11-29T09:00:00Z' } } },
      { value: 70, period: {} },
    ]);
    expect(rows).toEqual({ '2026-11-29T05': 120, '2026-11-29T09': 88 });
    expect(rowsFromOpenAq()).toEqual({});
  });
});

describe('fetchStation', () => {
  it('does nothing without a key', async () => {
    expect(await fetchStation(30, 75, undefined)).toEqual({ status: 'no_key', byKey: {} });
  });

  it('reports when no PM2.5 station is nearby', async () => {
    mockFetch(async () => jsonResponse({ results: [] }));
    expect((await fetchStation(30, 75, 'K')).status).toBe('no_station');
  });

  it('uses the nearest station that has enough recent readings and sends the key as a header', async () => {
    const fetch = mockFetch(async (url) =>
      url.includes('/locations')
        ? jsonResponse({
            results: [location('Far', 30.5, 75.5, 2), location('Near', 30.01, 75.01, 1)],
          })
        : jsonResponse({ results: hourly(10) }),
    );
    const result = await fetchStation(30, 75, 'SECRET');
    expect(result.name).toBe('Near');
    expect(Object.keys(result.byKey)).toHaveLength(10);
    expect(result.tried[0]).toMatchObject({ name: 'Near', rows: 10 });
    expect(fetch.mock.calls[0][1].headers['X-API-Key']).toBe('SECRET');
    expect(fetch.mock.calls[0][0]).not.toContain('SECRET');
  });

  it('skips a nearby station that stopped reporting and tries the next one', async () => {
    mockFetch(async (url) => {
      if (url.includes('/locations')) {
        return jsonResponse({
          results: [location('Silent', 30.01, 75.01, 1), location('Active', 30.1, 75.1, 2)],
        });
      }
      return jsonResponse({ results: url.includes('/sensors/1/') ? hourly(2) : hourly(12) });
    });
    const result = await fetchStation(30, 75, 'K');
    expect(result.name).toBe('Active');
    expect(result.tried.map((t) => t.name)).toEqual(['Silent', 'Active']);
  });

  it('keeps the diagnostics, and no readings, when no station has enough data', async () => {
    mockFetch(async (url) =>
      url.includes('/locations')
        ? jsonResponse({ results: [location('Quiet', 30.01, 75.01, 1)] })
        : jsonResponse({ results: hourly(1) }),
    );
    const result = await fetchStation(30, 75, 'K');
    expect(result.byKey).toEqual({});
    expect(result.stale).toBe(true);
    expect(result.tried[0].rows).toBe(1);
  });

  it('records a station whose data request fails and moves on', async () => {
    mockFetch(async (url) => {
      if (url.includes('/locations')) {
        return jsonResponse({
          results: [location('Broken', 30.01, 75.01, 1), location('Fine', 30.1, 75.1, 2)],
        });
      }
      return url.includes('/sensors/1/') ? failure(500) : jsonResponse({ results: hourly(8) });
    });
    const result = await fetchStation(30, 75, 'K');
    expect(result.name).toBe('Fine');
    expect(result.tried[0].error).toMatch(/500/);
  });
});
