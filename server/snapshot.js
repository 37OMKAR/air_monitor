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

/** Pure assembly step (also used by demo mode and tests). */
export function snapshotFrom({ lat, lon, aq, wx, firms, station, nowKeyOverride }) {
  const offset = aq.utc_offset_seconds ?? 0;
  const wxIdx = Object.fromEntries((wx.hourly?.time || []).map((t, i) => [t, i]));
  const g = (name, t) => {
    const i = wxIdx[t];
    return i == null ? null : wx.hourly[name][i];
  };

  const camsByKey = {};
  const hours = aq.hourly.time.map((time, i) => {
    const pm25 = aq.hourly.pm2_5[i];
    camsByKey[toUtcKey(time, offset)] = pm25;
    return {
      time,
      pm25,
      pm10: aq.hourly.pm10[i],
      no2: aq.hourly.nitrogen_dioxide[i],
      blh: g('boundary_layer_height', time),
      wind: g('wind_speed_10m', time),
      wdir: g('wind_direction_10m', time),
      w850: g('wind_speed_850hPa', time),
      d850: g('wind_direction_850hPa', time),
      rh: g('relative_humidity_2m', time),
    };
  });

  const nowKey = nowKeyOverride ?? localNowKey(offset);
  let nowIndex = hours.findIndex((h) => h.time.slice(0, 13) === nowKey.slice(0, 13));
  if (nowIndex < 0) nowIndex = Math.min(48, hours.length - 1);

  const nowUtc = toUtcKey(hours[nowIndex].time, offset);
  const pairs = pairSeries(station.byKey, camsByKey, nowUtc, 48);
  const corr = biasRatio(pairs);
  const strip = ventilationStrip(hours);
  hours.forEach((h, i) => {
    h.pm25c = h.pm25 == null ? null : h.pm25 * corr.r;
    Object.assign(h, { vi: strip[i].vi, trapped: strip[i].trapped, level: strip[i].level });
  });

  const upcomingStrip = strip.slice(nowIndex, nowIndex + 24);
  const best = bestWindow(upcomingStrip, { len: 2 });
  const cur = hours[nowIndex];
  return {
    meta: {
      lat,
      lon,
      utcOffsetSeconds: offset,
      fetchedAt: new Date().toISOString(),
      timezone: aq.timezone,
      sources: { firms: firms.status, station: station.status },
    },
    nowIndex,
    hours,
    correction: {
      ...corr,
      station: station.name ? { name: station.name, distKm: station.distKm } : null,
      status: station.status,
      tried: station.tried ?? null,
    },
    best: best && { ...best, startIndex: nowIndex + best.startIndex },
    smoke: {
      ...smokeRisk({ lat, lon, fires: firms.fires, upwindDeg: cur.d850, wind850Kmh: cur.w850 }),
      fireFeedStatus: firms.status,
    },
    fires: firms.fires.slice(0, 600),
    freshness: {
      fetchedAt: new Date().toISOString(),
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
