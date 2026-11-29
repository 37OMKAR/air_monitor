import { getOk } from '../http.js';

const HOUR_MS = 3600e3;
const BOX_DEGREES = 4; // search box: +/- 4 degrees around the user
const LOW_MODIS_CONFIDENCE = 30;
const FIRMS_DAY_RANGE = 2; // DAY_RANGE=1 is only the current UTC day (nearly empty just after 00:00 UTC)
const DEDUPE_CELL_DEGREES = 0.01; // ~1 km

/** "2026-11-28" + "0830" -> "2026-11-28T08:30Z" (UTC acquisition time), or null if either part is missing. */
function acquiredAt({ date, time }) {
  if (!date || !time) return null;
  const hhmm = String(time).padStart(4, '0');
  return `${date}T${hhmm.slice(0, 2)}:${hhmm.slice(2)}Z`;
}

/** Latest detection time as an ISO-like UTC string, or null. */
export function newestFire(fires) {
  return fires.map(acquiredAt).reduce((best, t) => (t && (!best || t > best) ? t : best), null);
}

// VIIRS confidence is l/n/h; MODIS confidence is 0-100. Low-confidence detections are dropped in both.
const isLowConfidence = (c) => (/^\d+$/.test(c) ? Number(c) < LOW_MODIS_CONFIDENCE : c === 'l');

/** Parse a FIRMS area-API CSV into fire records (low-confidence detections dropped). */
export function parseFirmsCsv(text) {
  const [head, ...rows] = text.trim().split('\n');
  if (!head.startsWith('latitude')) throw new Error(`FIRMS: ${text.slice(0, 120)}`);
  const columns = head.split(',');
  const col = (name) => columns.indexOf(name);
  return rows
    .map((row) => row.split(','))
    .map((c) => ({
      lat: Number(c[col('latitude')]),
      lon: Number(c[col('longitude')]),
      frp: Number(c[col('frp')]),
      confidence: c[col('confidence')],
      date: c[col('acq_date')],
      time: c[col('acq_time')],
    }))
    .filter(
      (f) => !isLowConfidence(f.confidence) && Number.isFinite(f.lat) && Number.isFinite(f.lon),
    );
}

/** Satellites often see the same fire: keep one detection per ~1 km cell (strongest FRP). Counts stay conservative ("at least"). */
export function dedupeFires(fires, cell = DEDUPE_CELL_DEGREES) {
  const best = new Map();
  for (const f of fires) {
    const key = `${Math.round(f.lat / cell)}:${Math.round(f.lon / cell)}`;
    if (!best.has(key) || (f.frp || 0) > (best.get(key).frp || 0)) best.set(key, f);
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
    const stamp = acquiredAt(f);
    if (!stamp) return true;
    const t = Date.parse(`${stamp.slice(0, -1)}:00Z`);
    return Number.isNaN(t) || (now - t <= hours * HOUR_MS && t - now < HOUR_MS);
  });
}

const firmsUrl = (key, source, box) =>
  `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/${source}/${box}/${FIRMS_DAY_RANGE}`;

const boundingBox = (lat, lon) =>
  [lon - BOX_DEGREES, lat - BOX_DEGREES, lon + BOX_DEGREES, lat + BOX_DEGREES]
    .map((v) => v.toFixed(3))
    .join(',');

/**
 * Fires in the last 24 h around a point, merged across feeds. A failing feed is skipped and reported as
 * "partial"; only if every feed fails does this throw.
 */
export async function fetchFires(
  lat,
  lon,
  key,
  { sources = FIRMS_SOURCES, now = Date.now() } = {},
) {
  if (!key) return { status: 'no_key', fires: [] };
  const box = boundingBox(lat, lon);
  const results = await Promise.allSettled(
    sources.map(async (source) =>
      parseFirmsCsv(await (await getOk(firmsUrl(key, source, box))).text()),
    ),
  );
  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  if (!fulfilled.length) throw new Error(results[0].reason?.message || 'FIRMS unavailable');
  const status =
    fulfilled.length === results.length
      ? 'ok'
      : `partial (${fulfilled.length}/${results.length} feeds)`;
  return {
    sources: sources.filter((_, i) => results[i].status === 'fulfilled'),
    status,
    fires: dedupeFires(
      withinHours(
        fulfilled.flatMap((r) => r.value),
        24,
        now,
      ),
    ),
  };
}
