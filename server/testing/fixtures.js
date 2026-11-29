// Shared test fixtures: a synthetic forecast, a sample child, and helpers for faking fetch.
import { vi } from 'vitest';
import { ventilationStrip } from '../../src/logic/trap.js';

/** Three days of hourly data: smoggy and trapped except for a clean, ventilated afternoon (12:00-17:00). */
export function syntheticSnapshot() {
  const hours = [];
  for (let day = 0; day < 3; day++) {
    for (let h = 0; h < 24; h++) {
      const afternoon = h >= 12 && h <= 17;
      hours.push({
        time: `2026-11-${28 + day}T${String(h).padStart(2, '0')}:00`,
        pm25c: afternoon ? 60 : 220,
        pm25: afternoon ? 60 : 220,
        blh: afternoon ? 1800 : 150,
        wind: afternoon ? 18 : 3,
        w850: 20,
        d850: 315,
      });
    }
  }
  const strip = ventilationStrip(hours);
  hours.forEach((hour, i) => Object.assign(hour, strip[i], { time: hour.time }));
  return {
    nowIndex: 0,
    hours,
    best: null,
    smoke: {
      label: 'At least 2 fires upwind within 400 km',
      count: 2,
      etaHours: 5.4,
      nearest: { distKm: 108 },
    },
  };
}

export const kid = {
  id: 'k',
  name: 'Aarav',
  age: 8,
  activity: 'moderate',
  startHour: 7,
  durationH: 2,
  homePlace: 'indoor_closed',
};

export const grandparent = {
  id: 'g',
  name: 'Dadi',
  age: 72,
  activity: 'light',
  startHour: 6,
  durationH: 1,
};

/** Replaces global fetch with a vitest mock; call vi.unstubAllGlobals() in afterEach. */
export function mockFetch(handler) {
  const fn = vi.fn(handler);
  vi.stubGlobal('fetch', fn);
  return fn;
}

export const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});

export const failure = (status, text = 'error') => ({ ok: false, status, text: async () => text });

/** A Gemini reply that is plain text. */
export const geminiText = (text) =>
  jsonResponse({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] });

/** A Gemini reply asking us to run a tool. */
export const geminiCall = (name, args) =>
  jsonResponse({
    candidates: [{ content: { role: 'model', parts: [{ functionCall: { name, args } }] } }],
  });

export const timeoutError = () => Object.assign(new Error('timed out'), { name: 'TimeoutError' });
