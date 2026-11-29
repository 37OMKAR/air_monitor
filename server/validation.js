// Input validation for request bodies and query strings. Everything from the network is untrusted.

export const ACTIVITIES = ['rest', 'light', 'moderate', 'heavy'];
export const HOME_PLACES = ['indoor_open', 'indoor_closed', 'indoor_purifier'];
export const LANGUAGES = ['en', 'hi', 'mr', 'pa'];
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_FAMILY = 8;
export const MAX_IMAGE_CHARS = 3_000_000;

/** A finite number within [lo, hi], else null. */
export function num(value, lo, hi) {
  const n = Number(value);
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
}

export const pickLanguage = (lang) => (LANGUAGES.includes(lang) ? lang : 'en');
export const pickImageType = (mime) => (IMAGE_TYPES.includes(mime) ? mime : 'image/jpeg');

/** Validates and clamps the family list. Returns null if anything is unusable. */
export function sanitizeMembers(raw) {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_FAMILY) return null;
  const members = [];
  for (const [i, m] of raw.entries()) {
    const age = num(m.age, 0, 110);
    const startHour = num(m.startHour, 0, 23);
    const durationH = num(m.durationH, 1, 6);
    if (age == null || startHour == null || durationH == null) return null;
    if (!ACTIVITIES.includes(m.activity)) return null;
    members.push({
      id: String(m.id ?? i).slice(0, 20),
      name: String(m.name || `Person ${i + 1}`).slice(0, 30),
      age: Math.round(age),
      startHour: Math.round(startHour),
      durationH: Math.round(durationH),
      activity: m.activity,
      homePlace: HOME_PLACES.includes(m.homePlace) ? m.homePlace : 'indoor_closed',
    });
  }
  return members;
}
