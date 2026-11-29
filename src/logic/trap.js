/** Ventilation index VI = BLH (m) × wind (m/s). wind given in km/h (Open-Meteo default). */
export const VI_TRAPPED = 6000;
export const WIND_TRAPPED_KMH = 10;
export const VI_GOOD = 10000;

export function ventilationIndex(blhM, windKmh) {
  return blhM * (windKmh / 3.6);
}

/** Trapped = VI < 6000 AND wind < 10 km/h. */
export function classify(blhM, windKmh) {
  const vi = ventilationIndex(blhM, windKmh);
  const trapped = vi < VI_TRAPPED && windKmh < WIND_TRAPPED_KMH;
  const level = trapped ? 'red' : vi < VI_GOOD ? 'amber' : 'green';
  return { vi, trapped, level };
}

/** hours: [{ time, blh, wind }] → hourly strip */
export function ventilationStrip(hours) {
  return hours.map((h) => {
    if (h.blh == null || h.wind == null)
      return { time: h.time, vi: null, trapped: false, level: 'unknown' };
    return { time: h.time, ...classify(h.blh, h.wind) };
  });
}

export const hourOfDay = (time) => Number(time.slice(11, 13));

/**
 * Best ventilation window: contiguous `len` hours with highest mean VI,
 * only within [dayStart, dayEnd] local hours. Returns null if none.
 */
export function bestWindow(strip, { len = 2, dayStart = 6, dayEnd = 21 } = {}) {
  let best = null;
  for (let i = 0; i + len <= strip.length; i++) {
    const w = strip.slice(i, i + len);
    if (w.some((s) => s.vi == null || hourOfDay(s.time) < dayStart || hourOfDay(s.time) > dayEnd))
      continue;
    // must be consecutive hours (no day wrap)
    if (hourOfDay(w[len - 1].time) - hourOfDay(w[0].time) !== len - 1) continue;
    const mean = w.reduce((a, s) => a + s.vi, 0) / len;
    if (!best || mean > best.meanVi) {
      best = {
        startIndex: i,
        start: w[0].time,
        endHour: hourOfDay(w[len - 1].time) + 1,
        startHour: hourOfDay(w[0].time),
        meanVi: mean,
        anyTrapped: w.some((s) => s.trapped),
      };
    }
  }
  return best;
}
