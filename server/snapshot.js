import { ventilationStrip, bestWindow } from '../src/logic/trap.js';
import { smokeRisk } from '../src/logic/smoke.js';
import { biasRatio, pairSeries } from '../src/logic/correct.js';
import { localNowKey, toUtcKey } from './http.js';
import { fetchOpenMeteo } from './sources/openmeteo.js';
import { fetchFires, newestFire } from './sources/firms.js';
import { fetchStation } from './sources/openaq.js';

export async function buildSnapshot(lat, lon, env = process.env) {
  const [{ aq, wx }, firms, station] = await Promise.all([
    fetchOpenMeteo(lat, lon),
    fetchFires(lat, lon, env.FIRMS_KEY).catch((e) => ({
      status: 'error: ' + e.message,
      fires: [],
    })),
    fetchStation(lat, lon, env.OPENAQ_KEY).catch((e) => ({
      status: 'error: ' + e.message,
      byKey: {},
    })),
  ]);
  return snapshotFrom({ lat, lon, aq, wx, firms, station });
}

const WEATHER_FIELDS = {
  blh: 'boundary_layer_height',
  wind: 'wind_speed_10m',
  wdir: 'wind_direction_10m',
  w850: 'wind_speed_850hPa',
  d850: 'wind_direction_850hPa',
  rh: 'relative_humidity_2m',
};
const FALLBACK_NOW_INDEX = 48; // two days of history precede "now" in Open-Meteo's hourly arrays
const FORECAST_HOURS = 24;
const FIRE_LIMIT = 600; // fires sent to the browser for the map

/** Joins the air-quality and weather arrays by time. Also returns the model PM2.5 keyed by UTC hour. */
function mergeHourly(aq, wx, offsetSeconds) {
  const weatherIndex = Object.fromEntries((wx.hourly?.time || []).map((t, i) => [t, i]));
  const weather = (field, time) => {
    const i = weatherIndex[time];
    return i == null ? null : wx.hourly[WEATHER_FIELDS[field]][i];
  };
  const camsByKey = {};
  const hours = aq.hourly.time.map((time, i) => {
    camsByKey[toUtcKey(time, offsetSeconds)] = aq.hourly.pm2_5[i];
    const hour = {
      time,
      pm25: aq.hourly.pm2_5[i],
      pm10: aq.hourly.pm10[i],
      no2: aq.hourly.nitrogen_dioxide[i],
    };
    for (const field of Object.keys(WEATHER_FIELDS)) hour[field] = weather(field, time);
    return hour;
  });
  return { hours, camsByKey };
}

const findNowIndex = (hours, nowKey) => {
  const index = hours.findIndex((h) => h.time.slice(0, 13) === nowKey.slice(0, 13));
  return index >= 0 ? index : Math.min(FALLBACK_NOW_INDEX, hours.length - 1);
};

/** Adds the corrected PM2.5 and the ventilation fields to every hour (mutates `hours`). */
function annotateHours(hours, ratio) {
  const strip = ventilationStrip(hours);
  hours.forEach((h, i) => {
    h.pm25c = h.pm25 == null ? null : h.pm25 * ratio;
    Object.assign(h, { vi: strip[i].vi, trapped: strip[i].trapped, level: strip[i].level });
  });
  return strip;
}

/** Pure assembly step (also used by demo mode and tests). */
export function snapshotFrom({ lat, lon, aq, wx, firms, station, nowKeyOverride }) {
  const offset = aq.utc_offset_seconds ?? 0;
  const { hours, camsByKey } = mergeHourly(aq, wx, offset);
  const nowIndex = findNowIndex(hours, nowKeyOverride ?? localNowKey(offset));

  const pairs = pairSeries(station.byKey, camsByKey, toUtcKey(hours[nowIndex].time, offset), 48);
  const correction = biasRatio(pairs);
  const strip = annotateHours(hours, correction.r);

  const best = bestWindow(strip.slice(nowIndex, nowIndex + FORECAST_HOURS), { len: 2 });
  const now = hours[nowIndex];
  const fetchedAt = new Date().toISOString();
  return {
    meta: {
      lat,
      lon,
      utcOffsetSeconds: offset,
      fetchedAt,
      timezone: aq.timezone,
      sources: { firms: firms.status, station: station.status },
    },
    nowIndex,
    hours,
    correction: {
      ...correction,
      station: station.name ? { name: station.name, distKm: station.distKm } : null,
      status: station.status,
      tried: station.tried ?? null,
    },
    best: best && { ...best, startIndex: nowIndex + best.startIndex },
    smoke: {
      ...smokeRisk({ lat, lon, fires: firms.fires, upwindDeg: now.d850, wind850Kmh: now.w850 }),
      fireFeedStatus: firms.status,
    },
    fires: firms.fires.slice(0, FIRE_LIMIT),
    freshness: {
      fetchedAt,
      newestFire: newestFire(firms.fires),
      firmsSources: firms.sources ?? null,
    },
  };
}

const CACHE_TTL_MS = 15 * 60 * 1000; // matches how often the upstream data meaningfully changes
const CACHE_MAX_ENTRIES = 200;
const cache = new Map();
export async function cachedSnapshot(lat, lon, env = process.env) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL_MS) return hit.v;
  const v = await buildSnapshot(Number(lat.toFixed(3)), Number(lon.toFixed(3)), env);
  cache.set(key, { t: Date.now(), v });
  if (cache.size > CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);
  return v;
}
