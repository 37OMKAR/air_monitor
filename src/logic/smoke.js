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

/**
 * Fires within ±halfAngle° of the upwind bearing (850 hPa wind FROM-direction) and ≤ maxKm.
 * ETA = distance / 850 hPa wind speed. Counts are a lower bound ("at least"):
 * satellite passes miss fires under cloud and between overpasses.
 */
export function smokeRisk({ lat, lon, fires, upwindDeg, wind850Kmh, maxKm = 400, halfAngle = 30 }) {
  if (upwindDeg == null || wind850Kmh == null)
    return {
      available: false,
      count: 0,
      atLeast: true,
      label: 'Upwind wind data unavailable',
      fires: [],
    };
  const hits = [];
  for (const f of fires) {
    const distKm = haversineKm(lat, lon, f.lat, f.lon);
    if (distKm > maxKm || distKm < 0.5) continue;
    const bearing = bearingDeg(lat, lon, f.lat, f.lon);
    if (angleDiff(bearing, upwindDeg) > halfAngle) continue;
    hits.push({ ...f, distKm, bearing, etaHours: wind850Kmh >= 1 ? distKm / wind850Kmh : null });
  }
  hits.sort((a, b) => a.distKm - b.distKm);
  const nearest = hits[0] ?? null;
  const count = hits.length;
  return {
    available: true,
    count,
    atLeast: true,
    upwindDeg,
    wind850Kmh,
    nearest,
    etaHours: nearest?.etaHours ?? null,
    label:
      count === 0
        ? 'No detected fires upwind (satellite may miss some)'
        : `At least ${count} fire${count === 1 ? '' : 's'} upwind within ${maxKm} km`,
    fires: hits,
  };
}
