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

export async function fetchFires(lat, lon, key) {
  if (!key) return { status: 'no_key', fires: [] };
  const [w, s, e, n] = [lon - 4, lat - 4, lon + 4, lat + 4].map((v) => v.toFixed(3));
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_SNPP_NRT/${w},${s},${e},${n}/1`;
  const text = await (await J(url)).text();
  const [head, ...rows] = text.trim().split('\n');
  if (!head.startsWith('latitude')) throw new Error('FIRMS: ' + text.slice(0, 120));
  const cols = head.split(',');
  const ix = (c) => cols.indexOf(c);
  const fires = rows.map((r) => r.split(',')).map((c) => ({
    lat: Number(c[ix('latitude')]), lon: Number(c[ix('longitude')]),
    frp: Number(c[ix('frp')]), confidence: c[ix('confidence')], date: c[ix('acq_date')], time: c[ix('acq_time')],
  })).filter((f) => f.confidence !== 'l' && Number.isFinite(f.lat));
  return { status: 'ok', fires };
}

/** OpenAQ v3: nearest PM2.5 station within 25 km, last 48 h hourly means. */
export async function fetchStation(lat, lon, key) {
  if (!key) return { status: 'no_key', byKey: {} };
  const h = { 'X-API-Key': key };
  const locs = await (await J(`https://api.openaq.org/v3/locations?coordinates=${lat},${lon}&radius=25000&parameters_id=2&limit=20`, { headers: h })).json();
  const cands = (locs.results || []).map((l) => ({
    name: l.name, distKm: haversineKm(lat, lon, l.coordinates.latitude, l.coordinates.longitude),
    sensor: (l.sensors || []).find((s) => s.parameter?.id === 2 || /pm25/i.test(s.parameter?.name || '')),
  })).filter((c) => c.sensor).sort((a, b) => a.distKm - b.distKm);
  if (!cands.length) return { status: 'no_station', byKey: {} };
  const st = cands[0];
  const from = new Date(Date.now() - 50 * 3600e3).toISOString();
  const data = await (await J(`https://api.openaq.org/v3/sensors/${st.sensor.id}/hours?datetime_from=${from}&limit=100`, { headers: h })).json();
  const byKey = {};
  for (const r of data.results || []) {
    const t = r.period?.datetimeFrom?.utc;
    if (t != null && r.value != null && r.value >= 0) byKey[t.slice(0, 13)] = r.value;
  }
  return { status: 'ok', name: st.name, distKm: st.distKm, byKey };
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
    correction: { ...corr, station: station.name ? { name: station.name, distKm: station.distKm } : null, status: station.status },
    best: bestWindow(upcomingStrip, { len: 2 }) && { ...bestWindow(upcomingStrip, { len: 2 }), startIndex: nowIndex + bestWindow(upcomingStrip, { len: 2 }).startIndex },
    smoke: { ...smokeRisk({ lat, lon, fires: firms.fires, upwindDeg: cur.d850, wind850Kmh: cur.w850 }), fireFeedStatus: firms.status },
    fires: firms.fires.slice(0, 600),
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
