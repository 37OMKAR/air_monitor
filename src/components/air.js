// Pure helpers for the Today screen (kept out of the components so they can be unit-tested).
import { doseOf } from '../logic/dose.js';

const NIGHT_BEFORE = 6;
const NIGHT_FROM = 19;
const HEAVY_PM25 = 120;
const HAZY_PM25 = 60;
const FORECAST_HOURS = 24;
const BEST_WINDOW_HOURS = 2;

export const hourOf = (hour) => Number(hour.time.slice(11, 13));

/** Which sky to paint: night, or by air quality (smog when heavy or trapped, hazy, clean). */
export function skyMode(hour) {
  const h = hourOf(hour);
  if (h < NIGHT_BEFORE || h >= NIGHT_FROM) return 'night';
  const pm = hour.pm25c ?? 0;
  if (pm >= HEAVY_PM25 || hour.trapped) return 'smog';
  return pm >= HAZY_PM25 ? 'hazy' : 'clean';
}

/** Cigarette equivalent of one hour of light outdoor activity for an adult, or null without PM2.5. */
export function cigarettesPerHour(hour) {
  if (hour.pm25c == null) return null;
  const slot = { conc: hour.pm25c, place: 'outdoor', activity: 'light', hours: 1 };
  return doseOf([slot], 30).cigarettes;
}

/** The next 24 hours of the snapshot, starting now. */
export const upcomingHours = (snap) =>
  snap.hours.slice(snap.nowIndex, snap.nowIndex + FORECAST_HOURS);

/** Is the i-th upcoming hour inside the highlighted best window? */
export function inBestWindow(snap, i) {
  const best = snap.best;
  if (!best) return false;
  const absolute = snap.nowIndex + i;
  return absolute >= best.startIndex && absolute < best.startIndex + BEST_WINDOW_HOURS;
}

export const roundOrDash = (value, suffix = '') =>
  value == null ? '–' : `${Math.round(value)}${suffix}`;
