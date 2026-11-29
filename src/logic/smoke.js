const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = rad(lat2 - lat1),
    dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Initial bearing from point 1 to point 2, degrees clockwise from north [0,360). */
export function bearingDeg(lat1, lon1, lat2, lon2) {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x =
    Math.cos(rad(lat1)) * Math.sin(rad(lat2)) -
    Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

export const angleDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

export function destination(lat, lon, bearing, km) {
  const d = km / R,
    b = rad(bearing),
    p1 = rad(lat),
    l1 = rad(lon);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 =
    l1 +
    Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [deg(p2), ((deg(l2) + 540) % 360) - 180];
}

export const SMOKE_MAX_KM = 400; // how far upwind a fire can be and still count
export const SMOKE_HALF_ANGLE_DEG = 30; // half-width of the upwind sector
const MIN_DISTANCE_KM = 0.5; // ignore detections at the user's own location
const MIN_WIND_FOR_ETA_KMH = 1; // below this an arrival time is meaningless

const UNAVAILABLE = Object.freeze({
  available: false,
  count: 0,
  atLeast: true,
  label: 'Upwind wind data unavailable',
  fires: [],
});

const smokeLabel = (count, maxKm) => {
  if (count === 0) return 'No detected fires upwind (satellite may miss some)';
  return `At least ${count} ${count === 1 ? 'fire' : 'fires'} upwind within ${maxKm} km`;
};

/** The fire as seen from the user (distance, bearing, ETA), or null when it is outside the upwind sector. */
function upwindHit(fire, { lat, lon, upwindDeg, wind850Kmh, maxKm, halfAngle }) {
  const distKm = haversineKm(lat, lon, fire.lat, fire.lon);
  if (distKm > maxKm || distKm < MIN_DISTANCE_KM) return null;
  const bearing = bearingDeg(lat, lon, fire.lat, fire.lon);
  if (angleDiff(bearing, upwindDeg) > halfAngle) return null;
  const etaHours = wind850Kmh >= MIN_WIND_FOR_ETA_KMH ? distKm / wind850Kmh : null;
  return { ...fire, distKm, bearing, etaHours };
}

/**
 * Fires within ±halfAngle° of the upwind bearing (850 hPa wind FROM-direction) and ≤ maxKm.
 * ETA = distance / 850 hPa wind speed. Counts are a lower bound ("at least"):
 * satellite passes miss fires under cloud and between overpasses.
 */
export function smokeRisk({
  lat,
  lon,
  fires,
  upwindDeg,
  wind850Kmh,
  maxKm = SMOKE_MAX_KM,
  halfAngle = SMOKE_HALF_ANGLE_DEG,
}) {
  if (upwindDeg == null || wind850Kmh == null) return UNAVAILABLE;
  const sector = { lat, lon, upwindDeg, wind850Kmh, maxKm, halfAngle };
  const hits = fires
    .map((fire) => upwindHit(fire, sector))
    .filter(Boolean)
    .sort((a, b) => a.distKm - b.distKm);
  const nearest = hits[0] ?? null;
  return {
    available: true,
    count: hits.length,
    atLeast: true,
    upwindDeg,
    wind850Kmh,
    nearest,
    etaHours: nearest?.etaHours ?? null,
    label: smokeLabel(hits.length, maxKm),
    fires: hits,
  };
}
