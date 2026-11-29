import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { buildSnapshot, cachedSnapshot, snapshotFrom } from './snapshot.js';
import { toUtcKey } from './http.js';
import { jsonResponse, mockFetch } from './testing/fixtures.js';

const OFFSET = 19800; // India, UTC+5:30
const HOURS = 168; // 2 days back + 5 ahead
const times = Array.from({ length: HOURS }, (_, i) =>
  new Date(Date.UTC(2026, 10, 27, 0, 0) + i * 3600e3).toISOString().slice(0, 16),
);
const NOW_INDEX = 58;
const NOW_KEY = times[NOW_INDEX].slice(0, 13);

const air = (pm25 = 100) => ({
  utc_offset_seconds: OFFSET,
  timezone: 'Asia/Kolkata',
  hourly: {
    time: times,
    pm2_5: times.map(() => pm25),
    pm10: times.map(() => 150),
    nitrogen_dioxide: times.map(() => 40),
  },
});

const weather = (overrides = {}, count = HOURS) => ({
  hourly: {
    time: times.slice(0, count),
    boundary_layer_height: times.slice(0, count).map(() => 200),
    wind_speed_10m: times.slice(0, count).map(() => 3),
    wind_direction_10m: times.slice(0, count).map(() => 300),
    wind_speed_850hPa: times.slice(0, count).map(() => 20),
    wind_direction_850hPa: times.slice(0, count).map(() => 315),
    relative_humidity_2m: times.slice(0, count).map(() => 70),
    ...overrides,
  },
});

const noFires = { status: 'ok', fires: [] };
const noStation = { status: 'no_key', byKey: {} };
const build = (extra = {}) =>
  snapshotFrom({
    lat: 30.9,
    lon: 75.85,
    aq: air(),
    wx: weather(),
    firms: noFires,
    station: noStation,
    nowKeyOverride: NOW_KEY,
    ...extra,
  });

describe('snapshotFrom', () => {
  it('joins weather to air quality by time and finds "now"', () => {
    const snap = build();
    expect(snap.hours).toHaveLength(HOURS);
    expect(snap.nowIndex).toBe(NOW_INDEX);
    expect(snap.hours[NOW_INDEX]).toMatchObject({
      pm25: 100,
      blh: 200,
      wind: 3,
      w850: 20,
      d850: 315,
      rh: 70,
    });
  });

  it('leaves weather empty for hours the weather feed does not cover', () => {
    const snap = build({ wx: weather({}, 100) });
    expect(snap.hours[150].blh).toBeNull();
    expect(snap.hours[150].level).toBe('unknown');
  });

  it('marks trapped hours from boundary-layer height and wind', () => {
    const snap = build();
    expect(snap.hours[NOW_INDEX].trapped).toBe(true);
    expect(snap.hours[NOW_INDEX].level).toBe('red');
  });

  it('falls back to a sensible hour when "now" is outside the data', () => {
    const snap = build({ nowKeyOverride: '2030-01-01T00' });
    expect(snap.nowIndex).toBe(48);
  });

  it('applies the station correction to every hour when enough readings pair up', () => {
    const byKey = {};
    for (let i = NOW_INDEX - 24; i <= NOW_INDEX; i++) byKey[toUtcKey(times[i], OFFSET)] = 50; // station reads half
    const snap = build({ station: { status: 'ok', name: 'Test station', distKm: 2, byKey } });
    expect(snap.correction).toMatchObject({ ok: true, r: 0.5 });
    expect(snap.hours[NOW_INDEX].pm25c).toBe(50);
    expect(snap.hours[NOW_INDEX + 10].pm25c).toBe(50);
    expect(snap.correction.station).toEqual({ name: 'Test station', distKm: 2 });
  });

  it('leaves values untouched without enough station readings', () => {
    const snap = build();
    expect(snap.correction).toMatchObject({ ok: false, r: 1 });
    expect(snap.hours[NOW_INDEX].pm25c).toBe(100);
  });

  it('keeps PM2.5 missing where the model has none', () => {
    const aq = air();
    aq.hourly.pm2_5[NOW_INDEX + 1] = null;
    expect(build({ aq }).hours[NOW_INDEX + 1].pm25c).toBeNull();
  });

  it('reports upwind smoke and freshness from the fires', () => {
    const snap = build({
      firms: {
        status: 'ok',
        sources: ['VIIRS_NOAA20_NRT'],
        fires: [{ lat: 31.9, lon: 74.85, date: '2026-11-28', time: '2130', frp: 5 }],
      },
    });
    expect(snap.smoke.count).toBe(1);
    expect(snap.smoke.label).toMatch(/^At least 1 fire upwind/);
    expect(snap.freshness.newestFire).toBe('2026-11-28T21:30Z');
    expect(snap.meta.sources.firms).toBe('ok');
    expect(snap.fires).toHaveLength(1);
  });

  it('computes the best window relative to the full hour array', () => {
    const wx = weather({
      boundary_layer_height: times.map((t) => (t.slice(11, 13) === '14' ? 2500 : 200)),
      wind_speed_10m: times.map((t) => (t.slice(11, 13) === '14' ? 20 : 3)),
    });
    const snap = build({ wx });
    expect(snap.best.startHour).toBeGreaterThanOrEqual(6);
    expect(times[snap.best.startIndex].slice(11, 13)).toBe(
      String(snap.best.startHour).padStart(2, '0'),
    );
  });
});

describe('buildSnapshot and cachedSnapshot', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${NOW_KEY}:30:00Z`).getTime() - OFFSET * 1000);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const serve = () =>
    mockFetch(async (url) => jsonResponse(url.includes('air-quality') ? air() : weather()));

  it('builds a snapshot from the two Open-Meteo calls when no keys are set', async () => {
    serve();
    const snap = await buildSnapshot(11.1, 22.2, {});
    expect(snap.meta.sources).toEqual({ firms: 'no_key', station: 'no_key' });
    expect(snap.hours[snap.nowIndex].time).toBe(times[NOW_INDEX]);
  });

  it('survives a failing fire or station service and says so', async () => {
    mockFetch(async (url) => {
      if (url.includes('open-meteo'))
        return jsonResponse(url.includes('air-quality') ? air() : weather());
      throw new Error('network down');
    });
    const snap = await buildSnapshot(11.2, 22.3, { FIRMS_KEY: 'k', OPENAQ_KEY: 'k' });
    expect(snap.meta.sources.firms).toMatch(/^error/);
    expect(snap.meta.sources.station).toMatch(/^error/);
    expect(snap.hours.length).toBe(HOURS);
  });

  it('caches by ~1 km grid cell for 15 minutes', async () => {
    const fetch = serve();
    await cachedSnapshot(12.345, 23.456, {});
    await cachedSnapshot(12.3451, 23.4561, {}); // same cell
    expect(fetch).toHaveBeenCalledTimes(2); // air quality + weather, once
    vi.setSystemTime(Date.now() + 16 * 60 * 1000);
    await cachedSnapshot(12.345, 23.456, {});
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('does not share a cache entry between different places', async () => {
    const fetch = serve();
    await cachedSnapshot(40.1, 50.1, {});
    await cachedSnapshot(41.1, 51.1, {});
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});
