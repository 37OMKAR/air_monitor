import { doseOf, doseSaved } from '../src/logic/dose.js';
import { hourOfDay } from '../src/logic/trap.js';

const HOURS_AHEAD = 24;
const DOSE_TIE_EPSILON = 1e-9;
const NO_SAVING = { doseSavedUg: 0, cigarettesSaved: 0 };

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const pad = (h) => `${String(h).padStart(2, '0')}:00`;
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Dose for one outdoor (or indoor) window of hourly slots starting at `index` in snapshot.hours.
 * Returns null when the window runs past the data or any hour has no PM2.5.
 */
export function windowDose(
  member,
  snapshot,
  { index, duration = member.durationH, place = 'outdoor', activity = member.activity },
) {
  const slice = snapshot.hours.slice(index, index + duration);
  if (slice.length < duration || slice.some((h) => h.pm25c == null)) return null;
  const slots = slice.map((h) => ({ conc: h.pm25c, place, activity, hours: 1 }));
  const { dose, cigarettes } = doseOf(slots, member.age);
  const ventilation = slice.map((h) => h.vi).filter((v) => v != null);
  const startHour = hourOfDay(slice[0].time);
  return {
    startIndex: index,
    startTime: slice[0].time,
    startHour,
    endHour: (startHour + duration) % 24,
    durationH: duration,
    place,
    activity,
    meanPm25: mean(slice.map((h) => h.pm25c)),
    meanVi: ventilation.length ? mean(ventilation) : null,
    anyTrapped: slice.some((h) => h.trapped),
    doseUg: dose,
    cigarettes,
  };
}

/** Children and older adults are not sent out before 06:00 or after 19:00. */
const allowedHours = (age) => (age <= 12 || age >= 70 ? [6, 19] : [5, 21]);

const forecastRange = (snapshot) => [
  snapshot.nowIndex,
  Math.min(snapshot.hours.length, snapshot.nowIndex + HOURS_AHEAD),
];

/** The window the person would normally take: the next time their usual start hour comes round. */
function usualWindow(member, snapshot, [start, end]) {
  for (let i = start; i < end; i++) {
    if (hourOfDay(snapshot.hours[i].time) === member.startHour) {
      return windowDose(member, snapshot, { index: i });
    }
  }
  return null;
}

/** The lowest-dose window of the same length that starts and ends within the person's allowed hours. */
function cleanestWindow(member, snapshot, [start, end]) {
  const [earliest, latest] = allowedHours(member.age);
  let best = null;
  for (let i = start; i + member.durationH <= end; i++) {
    const hour = hourOfDay(snapshot.hours[i].time);
    if (hour < earliest || hour + member.durationH > latest + 1) continue;
    const candidate = windowDose(member, snapshot, { index: i });
    if (candidate && (!best || candidate.doseUg < best.doseUg - DOSE_TIE_EPSILON)) best = candidate;
  }
  return best;
}

const savedBetween = (from, to) => (from && to ? doseSaved(from.doseUg, to.doseUg) : null);

export function planMember(member, snapshot) {
  const range = forecastRange(snapshot);
  const baseline = usualWindow(member, snapshot, range);
  const cleanest = cleanestWindow(member, snapshot, range);
  // On a tie, keep the person's usual time: moving for no saving would only be noise.
  const notBetter = baseline && cleanest && cleanest.doseUg >= baseline.doseUg - DOSE_TIE_EPSILON;
  const recommended = notBetter ? baseline : cleanest;
  const indoorAlt = baseline
    ? windowDose(member, snapshot, {
        index: baseline.startIndex,
        place: member.homePlace || 'indoor_closed',
        activity: 'light',
      })
    : null;
  return {
    member_id: member.id,
    name: member.name,
    age: member.age,
    activity: member.activity,
    baseline,
    recommended,
    indoorAlt,
    indoorSaved: savedBetween(baseline, indoorAlt),
    ...(savedBetween(baseline, recommended) ?? NO_SAVING),
    changed: Boolean(baseline && recommended && recommended.startIndex !== baseline.startIndex),
  };
}

function timingTip({ baseline: usual, recommended: best, changed, doseSavedUg }) {
  if (best && changed && doseSavedUg > 0) {
    return {
      text: `Go out at ${pad(best.startHour)} instead of ${pad(usual.startHour)}.`,
      physics: best.anyTrapped
        ? 'Air near the ground is less stuck at that hour, so pollution is thinner.'
        : 'Warmer, windier hours mix pollution into a deeper layer, so the air you breathe is cleaner.',
    };
  }
  if (!usual) return null;
  return {
    text: `Your usual time (${pad(usual.startHour)}) is already the cleanest slot today.`,
    physics: 'Pollution is lowest when the mixing layer is deepest and wind is strongest.',
  };
}

function indoorTip({ baseline, indoorSaved }) {
  if (!(indoorSaved?.doseSavedUg > 0) || !(baseline?.meanPm25 > 60)) return null;
  return {
    text: 'Keep windows shut and use a purifier or stay in a closed room if the air is bad.',
    physics: 'Walls and filters block most fine particles from reaching you.',
  };
}

function smokeTip({ smoke }) {
  if (!(smoke?.count > 0)) return null;
  return {
    text: `${smoke.label}; smoke may arrive in about ${plural(Math.round(smoke.etaHours ?? 0), 'hour')}.`,
    physics: 'Winds a km above ground carry smoke from upwind fires towards you.',
  };
}

/** Rule-based tips (English) used when Gemini is unavailable or its output fails the number guard. */
export function ruleTips(plan, snapshot) {
  return [timingTip(plan), indoorTip(plan), smokeTip(snapshot)].filter(Boolean).slice(0, 3);
}
