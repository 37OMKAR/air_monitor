// Sample data for the no-keys demo (?demo=1) and the blank starting family.
export const DEMO_FAMILY = [
  { id: 'a', name: 'Aarav', age: 8, activity: 'moderate', startHour: 7, durationH: 2 },
  { id: 'b', name: 'Dadi', age: 72, activity: 'light', startHour: 6, durationH: 1 },
  { id: 'c', name: 'Meera', age: 34, activity: 'heavy', startHour: 6, durationH: 1 },
];
export const DEMO_LOC = { lat: 28.61, lon: 77.21 };
export const BLANK_FAMILY = [
  { id: 'm0', name: '', age: 35, activity: 'light', startHour: 7, durationH: 1 },
];

export const isDemoUrl = () => new URLSearchParams(location.search).has('demo');

/** A blank person with sensible defaults, for the "Add person" button. */
export const newMember = () => ({
  id: `m${Date.now()}`,
  name: '',
  age: 30,
  activity: 'light',
  startHour: 7,
  durationH: 1,
});
