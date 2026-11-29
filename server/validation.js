// Input validation for request bodies and query strings. Everything from the network is untrusted.
import { ACTIVITIES, HOME_PLACES, LANGUAGES, MAX_FAMILY } from '../src/logic/limits.js';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_CHARS = 3_000_000;

/** A finite number within [lo, hi], else null. */
export function num(value, lo, hi) {
  const n = Number(value);
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
}

export const pickLanguage = (lang) => (LANGUAGES.includes(lang) ? lang : 'en');
export const pickImageType = (mime) => (IMAGE_TYPES.includes(mime) ? mime : 'image/jpeg');

/** One validated family member, or null if any field is unusable. */
function sanitizeMember(m, index) {
  const age = num(m.age, 0, 110);
  const startHour = num(m.startHour, 0, 23);
  const durationH = num(m.durationH, 1, 6);
  const usable = [age, startHour, durationH].every((v) => v != null);
  if (!usable || !ACTIVITIES.includes(m.activity)) return null;
  return {
    id: String(m.id ?? index).slice(0, 20),
    name: String(m.name || `Person ${index + 1}`).slice(0, 30),
    age: Math.round(age),
    startHour: Math.round(startHour),
    durationH: Math.round(durationH),
    activity: m.activity,
    homePlace: HOME_PLACES.includes(m.homePlace) ? m.homePlace : 'indoor_closed',
  };
}

/** Validates and clamps the family list. Returns null if the list or any member is unusable. */
export function sanitizeMembers(raw) {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_FAMILY) return null;
  const members = raw.map(sanitizeMember);
  return members.includes(null) ? null : members;
}
