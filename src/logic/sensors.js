/** GPS speed (m/s) → travel mode. */
export function modeFromSpeed(ms) {
  if (ms == null || Number.isNaN(ms)) return 'unknown';
  if (ms < 0.6) return 'still';
  if (ms < 2.5) return 'walking';
  if (ms < 7) return 'cycling';
  return 'vehicle';
}

/**
 * Step detection from accelerometer magnitude samples [{t (ms), mag (m/s², gravity-included)}].
 * Removes the mean, counts upward threshold crossings with a refractory period.
 */
export function detectSteps(samples, { threshold = 1.0, minGapMs = 280 } = {}) {
  if (samples.length < 3) return [];
  const mean = samples.reduce((a, s) => a + s.mag, 0) / samples.length;
  const steps = [];
  let last = -Infinity;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1].mag - mean,
      b = samples[i].mag - mean;
    if (a < threshold && b >= threshold && samples[i].t - last >= minGapMs) {
      steps.push(samples[i].t);
      last = samples[i].t;
    }
  }
  return steps;
}

export function cadencePerMin(samples, opts) {
  if (samples.length < 3) return 0;
  const span = samples[samples.length - 1].t - samples[0].t;
  return span > 0 ? (detectSteps(samples, opts).length / span) * 60000 : 0;
}

/** steps/min → breathing activity level */
export function activityFromCadence(spm) {
  if (spm < 20) return 'rest';
  if (spm < 100) return 'light';
  if (spm < 130) return 'moderate';
  return 'heavy';
}

/** Travel mode → dose place for a live "right now" estimate (conservative: open exposure). */
export function placeFromMode(mode) {
  return mode === 'vehicle' ? 'vehicle_open' : 'outdoor';
}
