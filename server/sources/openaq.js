import { haversineKm } from '../../src/logic/smoke.js';
import { getOk } from '../http.js';

const hourKey = (reading) => {
  const stamp = reading.period?.datetimeFrom?.utc ?? reading.period?.datetimeTo?.utc;
  return stamp == null ? null : String(stamp).slice(0, 13);
};
const isUsable = (reading) => reading.value != null && reading.value >= 0;

/** OpenAQ /hours results -> { 'YYYY-MM-DDTHH' (UTC): value }. Negative or missing values are dropped. */
export function rowsFromOpenAq(results = []) {
  const byKey = {};
  for (const reading of results) {
    const key = hourKey(reading);
    if (key && isUsable(reading)) byKey[key] = reading.value;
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
  const locs = await (
    await getOk(
      `https://api.openaq.org/v3/locations?coordinates=${lat},${lon}&radius=25000&parameters_id=2&limit=20`,
      { headers: h },
    )
  ).json();
  const cands = (locs.results || [])
    .map((l) => ({
      name: l.name,
      distKm: haversineKm(lat, lon, l.coordinates.latitude, l.coordinates.longitude),
      sensor: (l.sensors || []).find(
        (s) => s.parameter?.id === 2 || /pm25/i.test(s.parameter?.name || ''),
      ),
    }))
    .filter((c) => c.sensor)
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, 3);
  if (!cands.length) return { status: 'no_station', byKey: {} };
  const from = new Date(Date.now() - 50 * 3600e3).toISOString().slice(0, 19) + 'Z';
  const to = new Date(Date.now() + 3600e3).toISOString().slice(0, 19) + 'Z';
  const tried = [];
  for (const st of cands) {
    let byKey = {};
    try {
      const data = await (
        await getOk(
          `https://api.openaq.org/v3/sensors/${st.sensor.id}/hours?datetime_from=${from}&datetime_to=${to}&limit=100`,
          { headers: h },
        )
      ).json();
      byKey = rowsFromOpenAq(data.results);
    } catch (e) {
      tried.push({ name: st.name, error: e.message });
      continue;
    }
    const keys = Object.keys(byKey).sort();
    tried.push({
      name: st.name,
      distKm: Math.round(st.distKm * 10) / 10,
      rows: keys.length,
      latest: keys.at(-1) ?? null,
    });
    if (keys.length >= 6) return { status: 'ok', name: st.name, distKm: st.distKm, byKey, tried };
  }
  return {
    status: 'ok',
    name: cands[0].name,
    distKm: cands[0].distKm,
    byKey: {},
    tried,
    stale: true,
  };
}
