// Barrel: data sources and snapshot assembly live in their own modules; this keeps imports stable.
export { fetchOpenMeteo } from './sources/openmeteo.js';
export {
  FIRMS_SOURCES,
  dedupeFires,
  fetchFires,
  newestFire,
  parseFirmsCsv,
  withinHours,
} from './sources/firms.js';
export { fetchStation, rowsFromOpenAq } from './sources/openaq.js';
export { buildSnapshot, cachedSnapshot, snapshotFrom } from './snapshot.js';
