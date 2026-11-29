import { doseOf, doseSaved } from '../src/logic/dose.js';
import { hourOfDay } from '../src/logic/trap.js';

export const HOURS_AHEAD = 24;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Dose for one outdoor window starting at absolute index `i` in snapshot.hours. */
export function windowDose(
  member,
  snapshot,
  i,
  duration = member.durationH,
  place = 'outdoor',
  activity = member.activity,
) {
  const slice = snapshot.hours.slice(i, i + duration);
  if (slice.length < duration || slice.some((h) => h.pm25c == null)) return null;
  const slots = slice.map((h) => ({ conc: h.pm25c, place, activity, hours: 1 }));
  const { dose, cigarettes } = doseOf(slots, member.age);
  const vi = slice.map((h) => h.vi).filter((v) => v != null);
  return {
    startIndex: i,
    startTime: slice[0].time,
    startHour: hourOfDay(slice[0].time),
    endHour: (hourOfDay(slice[0].time) + duration) % 24,
    durationH: duration,
    place,
    activity,
    meanPm25: slice.reduce((a, h) => a + h.pm25c, 0) / duration,
    meanVi: vi.length ? vi.reduce((a, v) => a + v, 0) / vi.length : null,
    anyTrapped: slice.some((h) => h.trapped),
    doseUg: dose,
    cigarettes,
  };
}

const allowedHours = (age) => (age <= 12 || age >= 70 ? [6, 19] : [5, 21]);

export function planMember(member, snapshot) {
  const start = snapshot.nowIndex,
    end = Math.min(snapshot.hours.length, start + HOURS_AHEAD);
  const dur = member.durationH;
  let baselineIdx = -1;
  for (let i = start; i < end; i++)
    if (hourOfDay(snapshot.hours[i].time) === member.startHour) {
      baselineIdx = i;
      break;
    }
  const baseline = baselineIdx >= 0 ? windowDose(member, snapshot, baselineIdx) : null;

  const [lo, hi] = allowedHours(member.age);
  let rec = null;
  for (let i = start; i + dur <= end; i++) {
    const h = hourOfDay(snapshot.hours[i].time);
    if (h < lo || h + dur > hi + 1) continue;
    const w = windowDose(member, snapshot, i);
    if (w && (!rec || w.doseUg < rec.doseUg - 1e-9)) rec = w;
  }
  const home = member.homePlace || 'indoor_closed';
  const indoorAlt = baseline
    ? windowDose(member, snapshot, baseline.startIndex, dur, home, 'light')
    : null;
  const saved =
    baseline && rec
      ? doseSaved(baseline.doseUg, rec.doseUg)
      : { doseSavedUg: 0, cigarettesSaved: 0 };
  const indoorSaved = baseline && indoorAlt ? doseSaved(baseline.doseUg, indoorAlt.doseUg) : null;
  return {
    member_id: member.id,
    name: member.name,
    age: member.age,
    activity: member.activity,
    baseline,
    recommended: rec,
    indoorAlt,
    indoorSaved,
    ...saved,
    changed: !!(baseline && rec && rec.startIndex !== baseline.startIndex),
  };
}

const pad = (h) => String(h).padStart(2, '0') + ':00';
/** Rule-based tips (English) used when Gemini is unavailable or its output fails the number guard. */
export function ruleTips(plan, snapshot) {
  const tips = [];
  const b = plan.baseline,
    r = plan.recommended;
  if (r && plan.changed && plan.doseSavedUg > 0) {
    tips.push({
      text: `Go out at ${pad(r.startHour)} instead of ${pad(b.startHour)}.`,
      physics: r.anyTrapped
        ? 'Air near the ground is less stuck at that hour, so pollution is thinner.'
        : 'Warmer, windier hours mix pollution into a deeper layer, so the air you breathe is cleaner.',
    });
  } else if (b) {
    tips.push({
      text: `Your usual time (${pad(b.startHour)}) is already the cleanest slot today.`,
      physics: 'Pollution is lowest when the mixing layer is deepest and wind is strongest.',
    });
  }
  if (plan.indoorSaved && plan.indoorSaved.doseSavedUg > 0 && b && b.meanPm25 > 60) {
    tips.push({
      text: 'Keep windows shut and use a purifier or stay in a closed room if the air is bad.',
      physics: 'Walls and filters block most fine particles from reaching you.',
    });
  }
  if (snapshot.smoke?.count > 0)
    tips.push({
      text: `${snapshot.smoke.label}; smoke may arrive in about ${plural(Math.round(snapshot.smoke.etaHours ?? 0), 'hour')}.`,
      physics: 'Winds a km above ground carry smoke from upwind fires towards you.',
    });
  return tips.slice(0, 3);
}
