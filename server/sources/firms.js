import { getOk } from '../http.js';

/** Latest detection time as an ISO-like UTC string, or null. */
export function newestFire(fires) {
  let best = null;
  for (const f of fires) {
    if (!f.date || !f.time) continue;
    const t = `${f.date}T${String(f.time)
      .padStart(4, '0')
      .replace(/(\d\d)(\d\d)/, '$1:$2')}Z`;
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
  return rows
    .map((r) => r.split(','))
    .map((c) => ({
      lat: Number(c[ix('latitude')]),
      lon: Number(c[ix('longitude')]),
      frp: Number(c[ix('frp')]),
      confidence: c[ix('confidence')],
      date: c[ix('acq_date')],
      time: c[ix('acq_time')],
    }))
    .filter((f) => !isLow(f.confidence) && Number.isFinite(f.lat) && Number.isFinite(f.lon));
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
export const FIRMS_SOURCES = (
  process.env.FIRMS_SOURCES || 'VIIRS_NOAA20_NRT,VIIRS_NOAA21_NRT,MODIS_NRT'
)
  .split(',')
  .map((x) => x.trim())
  .filter(Boolean);

/** Keep detections from the last `hours` hours (UTC acquisition time). FIRMS day ranges are whole UTC days. */
export function withinHours(fires, hours = 24, now = Date.now()) {
  return fires.filter((f) => {
    if (!f.date || !f.time) return true;
    const t = Date.parse(
      `${f.date}T${String(f.time)
        .padStart(4, '0')
        .replace(/(\d\d)(\d\d)/, '$1:$2')}:00Z`,
    );
    return Number.isNaN(t) || (now - t <= hours * 3600e3 && t - now < 3600e3);
  });
}

export async function fetchFires(lat, lon, key, sources = FIRMS_SOURCES, now = Date.now()) {
  if (!key) return { status: 'no_key', fires: [] };
  const [w, s, e, n] = [lon - 4, lat - 4, lon + 4, lat + 4].map((v) => v.toFixed(3));
  const results = await Promise.allSettled(
    sources.map(async (src) => {
      const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/${src}/${w},${s},${e},${n}/2`; // DAY_RANGE=1 is only the current UTC day (nearly empty just after 00:00 UTC), so ask for 2 and trim to 24 h
      return parseFirmsCsv(await (await getOk(url)).text());
    }),
  );
  const ok = results.filter((r) => r.status === 'fulfilled');
  if (!ok.length) throw new Error(results[0].reason?.message || 'FIRMS unavailable');
  return {
    sources: sources.filter((_, i) => results[i].status === 'fulfilled'),
    status: ok.length === results.length ? 'ok' : `partial (${ok.length}/${results.length} feeds)`,
    fires: dedupeFires(
      withinHours(
        ok.flatMap((r) => r.value),
        24,
        now,
      ),
    ),
  };
}
