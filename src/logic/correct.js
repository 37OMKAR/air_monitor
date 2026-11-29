export function median(arr) {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Bias ratio r = median(station / CAMS) over paired hours (caller passes the last 48 h).
 * Pairs with non-positive values are dropped. r is clamped to [0.25, 4] as a guard against
 * a broken station feed, and r=1 (uncorrected) is returned when fewer than minPairs pairs exist.
 */
export function biasRatio(pairs, { minPairs = 6, clamp = [0.25, 4] } = {}) {
  const ratios = pairs.filter((p) => p.station > 0 && p.cams > 0).map((p) => p.station / p.cams);
  if (ratios.length < minPairs) return { r: 1, n: ratios.length, ok: false };
  const r = Math.min(clamp[1], Math.max(clamp[0], median(ratios)));
  return { r, n: ratios.length, ok: true };
}

/** corrected = CAMS × r (nulls preserved) */
export const applyCorrection = (series, r) => series.map((v) => (v == null ? null : v * r));

/** Pair station and CAMS series by time key, limited to `hours` before and including nowKey. */
export function pairSeries(stationByKey, camsByKey, nowKey, hours = 48) {
  const keys = Object.keys(camsByKey)
    .filter((k) => k <= nowKey)
    .sort()
    .slice(-hours);
  return keys
    .filter((k) => stationByKey[k] != null && camsByKey[k] != null)
    .map((k) => ({ key: k, station: stationByKey[k], cams: camsByKey[k] }));
}
