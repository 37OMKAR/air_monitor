import { ventilationStrip, bestWindow } from '../src/logic/trap.js';
import { smokeRisk, haversineKm } from '../src/logic/smoke.js';
import { biasRatio, pairSeries } from '../src/logic/correct.js';

const J = async (url, opts) => {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${new URL(url).host} → HTTP ${r.status}`);
  return r;
};

const toUtcKey = (localTime, offsetSec) => new Date(Date.parse(localTime + ':00Z') - offsetSec * 1000).toISOString().slice(0, 13);
const localNowKey = (offsetSec) => new Date(Date.now() + offsetSec * 1000).toISOString().slice(0, 13);

export async function fetchOpenMeteo(lat, lon) {
  const base = `latitude=${lat}&longitude=${lon}&timezone=auto&past_days=2&forecast_days=5`;
  const [aq, wx] = await Promise.all([
    J(`https://air-quality-api.open-meteo.com/v1/air-quality?${base}&hourly=pm2_5,pm10,nitrogen_dioxide`).then((r) => r.json()),
    J(`https://api.open-meteo.com/v1/forecast?${base}&wind_speed_unit=kmh&hourly=boundary_layer_height,wind_speed_10m,wind_direction_10m,wind_speed_850hPa,wind_direction_850hPa,relative_humidity_2m`).then((r) => r.json()),
  ]);
  return { aq, wx };
}

/** Latest detection time as an ISO-like UTC string, or null. */
export function newestFire(fires) {
  let best = null;
  for (const f of fires) {
    if (!f.date || !f.time) continue;
    const t = `${f.date}T${String(f.time).padStart(4, '0').replace(/(\d\d)(\d\d)/, '$1:$2')}Z`;
    if (!best || t > best) best = t;
  }
  return best;
}

/** Parse a FIRMS area-API CSV into fire records (low-confidence detections dropped). */
export function parseFirmsCsv(text) {
  const [head, ...rows] = text.trim().split('\n');
  if (!head.startsWith('latitude')) throw new Error('FIRMS: ' + text.slice(0, 120));
  const cols = head.split(',');
  const ix = (c) => cols.indexOf(c);
  // VIIRS confidence is l/n/h; MODIS confidence is 0-100. Drop low-confidence detections in both.
  const isLow = (c) => (/^\d+$/.test(c) ? Number(c) < 30 : c === 'l');
  return rows.map((r) => r.split(',')).map((c) => ({
    lat: Number(c[ix('latitude')]), lon: Number(c[ix('longitude')]),
    frp: Number(c[ix('frp')]), confidence: c[ix('confidence')], date: c[ix('acq_date')], time: c[ix('acq_time')],
  })).filter((f) => !isLow(f.confidence) && Number.isFinite(f.lat) && Number.isFinite(f.lon));
}

/** Satellites often see the same fire: keep one detection per ~1 km cell (strongest FRP). Counts stay conservative ("at least"). */
export function dedupeFires(fires, cell = 0.01) {
  const best = new Map();
  for (const f of fires) {
    const k = `${Math.round(f.lat / cell)}:${Math.round(f.lon / cell)}`;
    if (!best.has(k) || (f.frp || 0) > (best.get(k).frp || 0)) best.set(k, f);
  }
  return [...best.values()];
}

// VIIRS S-NPP is listed by FIRMS as available only until 2 Nov 2026, so we use the feeds that run through the present:
// VIIRS NOAA-20, VIIRS NOAA-21 and MODIS near-real-time. A failing feed is skipped, the rest still count.
export const FIRMS_SOURCES = (process.env.FIRMS_SOURCES || 'VIIRS_NOAA20_NRT,VIIRS_NOAA21_NRT,MODIS_NRT').split(',').map((x) => x.trim()).filter(Boolean);

/** Keep detections from the last `hours` hours (UTC acquisition time). FIRMS day ranges are whole UTC days. */
export function withinHours(fires, hours = 24, now = Date.now()) {
  return fires.filter((f) => {
    if (!f.date || !f.time) return true;
    const t = Date.parse(`${f.date}T${String(f.time).padStart(4, '0').replace(/(\d\d)(\d\d)/, '$1:$2')}:00Z`);
    return Number.isNaN(t) || (now - t <= hours * 3600e3 && t - now < 3600e3);
  });
}

export async function fetchFires(lat, lon, key, sources = FIRMS_SOURCES, now = Date.now()) {
  if (!key) return { status: 'no_key', fires: [] };
  const [w, s, e, n] = [lon - 4, lat - 4, lon + 4, lat + 4].map((v) => v.toFixed(3));
  const results = await Promise.allSettled(sources.map(async (src) => {
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/${src}/${w},${s},${e},${n}/2`; // DAY_RANGE=1 is only the current UTC day (nearly empty just after 00:00 UTC), so ask for 2 and trim to 24 h
    return parseFirmsCsv(await (await J(url)).text());
  }));
  const ok = results.filter((r) => r.status === 'fulfilled');
  if (!ok.length) throw new Error(results[0].reason?.message || 'FIRMS unavailable');
  return { sources: sources.filter((_, i) => results[i].status === 'fulfilled'), status: ok.length === results.length ? 'ok' : `partial (${ok.length}/${results.length} feeds)`, fires: dedupeFires(withinHours(ok.flatMap((r) => r.value), 24, now)) };
}

/** OpenAQ /hours results -> { 'YYYY-MM-DDTHH' (UTC): value }. Negative or missing values are dropped. */
export function rowsFromOpenAq(results = []) {
  const byKey = {};
  for (const r of results) {
    const t = r.period?.datetimeFrom?.utc ?? r.period?.datetimeTo?.utc;
    if (t != null && r.value != null && r.value >= 0) byKey[String(t).slice(0, 13)] = r.value;
  }
  return byKey;
}

/**
 * OpenAQ v3: PM2.5 stations within 25 km. Tries the 3 nearest and uses the first with at least 6 hourly readings
 * in the last 48 h (a nearby station that stopped reporting is skipped). Always reports what it found, for diagnosis.
 */
export async function fetchStation(lat, lon, key) {
  if (!key) return { status: 'no_key', byKey: {} };
  const h = { 'X-API-Key': key };
  const locs = await (await J(`https://api.openaq.org/v3/locations?coordinates=${lat},${lon}&radius=25000&parameters_id=2&limit=20`, { headers: h })).json();
  const cands = (locs.results || []).map((l) => ({
    name: l.name, distKm: haversineKm(lat, lon, l.coordinates.latitude, l.coordinates.longitude),
    sensor: (l.sensors || []).find((s) => s.parameter?.id === 2 || /pm25/i.test(s.parameter?.name || '')),
  })).filter((c) => c.sensor).sort((a, b) => a.distKm - b.distKm).slice(0, 3);
  if (!cands.length) return { status: 'no_station', byKey: {} };
  const from = new Date(Date.now() - 50 * 3600e3).toISOString().slice(0, 19) + 'Z';
  const to = new Date(Date.now() + 3600e3).toISOString().slice(0, 19) + 'Z';
  const tried = [];
  for (const st of cands) {
    let byKey = {};
    try {
      const data = await (await J(`https://api.openaq.org/v3/sensors/${st.sensor.id}/hours?datetime_from=${from}&datetime_to=${to}&limit=100`, { headers: h })).json();
      byKey = rowsFromOpenAq(data.results);
    } catch (e) { tried.push({ name: st.name, error: e.message }); continue; }
    const keys = Object.keys(byKey).sort();
    tried.push({ name: st.name, distKm: Math.round(st.distKm * 10) / 10, rows: keys.length, latest: keys.at(-1) ?? null });
    if (keys.length >= 6) return { status: 'ok', name: st.name, distKm: st.distKm, byKey, tried };
  }
  return { status: 'ok', name: cands[0].name, distKm: cands[0].distKm, byKey: {}, tried, stale: true };
}

export async function buildSnapshot(lat, lon, env = process.env) {
  const [{ aq, wx }, firms, station] = await Promise.all([
    fetchOpenMeteo(lat, lon),
    fetchFires(lat, lon, env.FIRMS_KEY).catch((e) => ({ status: 'error: ' + e.message, fires: [] })),
    fetchStation(lat, lon, env.OPENAQ_KEY).catch((e) => ({ status: 'error: ' + e.message, byKey: {} })),
  ]);
  return snapshotFrom({ lat, lon, aq, wx, firms, station });
}

/** Pure assembly step (also used by demo mode and tests). */
export function snapshotFrom({ lat, lon, aq, wx, firms, station, nowKeyOverride }) {
  const offset = aq.utc_offset_seconds ?? 0;
  const wxIdx = Object.fromEntries((wx.hourly?.time || []).map((t, i) => [t, i]));
  const g = (name, t) => { const i = wxIdx[t]; return i == null ? null : wx.hourly[name][i]; };

  const camsByKey = {};
  const hours = aq.hourly.time.map((time, i) => {
    const pm25 = aq.hourly.pm2_5[i];
    camsByKey[toUtcKey(time, offset)] = pm25;
    return {
      time, pm25, pm10: aq.hourly.pm10[i], no2: aq.hourly.nitrogen_dioxide[i],
      blh: g('boundary_layer_height', time), wind: g('wind_speed_10m', time), wdir: g('wind_direction_10m', time),
      w850: g('wind_speed_850hPa', time), d850: g('wind_direction_850hPa', time), rh: g('relative_humidity_2m', time),
    };
  });

  const nowKey = nowKeyOverride ?? localNowKey(offset);
  let nowIndex = hours.findIndex((h) => h.time.slice(0, 13) === nowKey.slice(0, 13));
  if (nowIndex < 0) nowIndex = Math.min(48, hours.length - 1);

  const nowUtc = toUtcKey(hours[nowIndex].time, offset);
  const pairs = pairSeries(station.byKey, camsByKey, nowUtc, 48);
  const corr = biasRatio(pairs);
  const strip = ventilationStrip(hours);
  hours.forEach((h, i) => { h.pm25c = h.pm25 == null ? null : h.pm25 * corr.r; Object.assign(h, { vi: strip[i].vi, trapped: strip[i].trapped, level: strip[i].level }); });

  const upcomingStrip = strip.slice(nowIndex, nowIndex + 24);
  const cur = hours[nowIndex];
  return {
    meta: { lat, lon, utcOffsetSeconds: offset, fetchedAt: new Date().toISOString(), timezone: aq.timezone, sources: { firms: firms.status, station: station.status } },
    nowIndex, hours,
    correction: { ...corr, station: station.name ? { name: station.name, distKm: station.distKm } : null, status: station.status, tried: station.tried ?? null },
    best: bestWindow(upcomingStrip, { len: 2 }) && { ...bestWindow(upcomingStrip, { len: 2 }), startIndex: nowIndex + bestWindow(upcomingStrip, { len: 2 }).startIndex },
    smoke: { ...smokeRisk({ lat, lon, fires: firms.fires, upwindDeg: cur.d850, wind850Kmh: cur.w850 }), fireFeedStatus: firms.status },
    fires: firms.fires.slice(0, 600),
    freshness: { fetchedAt: new Date().toISOString(), newestFire: newestFire(firms.fires), firmsSources: firms.sources ?? null },
  };
}

const cache = new Map();
export async function cachedSnapshot(lat, lon, env = process.env) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < 15 * 60e3) return hit.v;
  const v = await buildSnapshot(Number(lat.toFixed(3)), Number(lon.toFixed(3)), env);
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return v;
}
