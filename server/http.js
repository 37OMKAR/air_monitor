// Shared HTTP and time helpers for the data sources.
const REQUEST_TIMEOUT_MS = 15_000;

/** fetch() with a timeout that throws a short, key-free error message on a non-2xx response. */
export async function getOk(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${new URL(url).host} → HTTP ${res.status}`);
  return res;
}

/** Open-Meteo local time ("2026-11-29T06:00") to a UTC hour key ("2026-11-29T00"). */
export const toUtcKey = (localTime, offsetSec) =>
  new Date(Date.parse(`${localTime}:00Z`) - offsetSec * 1000).toISOString().slice(0, 13);

/** The current local hour as a key in the same format as the hourly times. */
export const localNowKey = (offsetSec) =>
  new Date(Date.now() + offsetSec * 1000).toISOString().slice(0, 13);
