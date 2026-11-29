// Gemini REST client with model fallback.

// Model names get retired and individual models stall or overload from time to time. Try the last model that worked,
// then the configured one, then known fallbacks. A model that fails sits out for a few minutes (cool-down) so later
// requests do not waste time on it.
export const MODEL_FALLBACKS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
];
const COOL_DOWN_MS = 5 * 60_000;

let workingModel = null;
const coolingUntil = new Map();
const isCooling = (model) => (coolingUntil.get(model) ?? 0) > Date.now();

export function modelCandidates() {
  const all = [
    ...new Set([workingModel, process.env.GEMINI_MODEL, ...MODEL_FALLBACKS].filter(Boolean)),
  ];
  return [...all.filter((m) => !isCooling(m)), ...all.filter(isCooling)];
}

export function resetModelCache() {
  workingModel = null;
  coolingUntil.clear();
}

// Statuses that mean "this model, right now": retired (404), rate-limited (429) or overloaded/failing (5xx).
const RETRYABLE_STATUS = new Set([404, 429, 500, 502, 503, 504]);
const REQUEST_TIMEOUT_MS = 10_000; // per model attempt
export const TOTAL_BUDGET_MS = 40_000; // for one whole plan, however many attempts and tool rounds it takes

class GeminiHttpError extends Error {
  constructor(status, model, body) {
    super(`Gemini HTTP ${status} (${model}): ${body.slice(0, 200)}`);
    this.status = status;
  }
}

const isTimeout = (e) => e.name === 'TimeoutError' || e.name === 'AbortError';
const shouldTryNextModel = (e) =>
  isTimeout(e) || (e instanceof GeminiHttpError && RETRYABLE_STATUS.has(e.status));

async function callModel(model, body, deadline) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify(body),
      signal: deadline
        ? AbortSignal.any([AbortSignal.timeout(REQUEST_TIMEOUT_MS), deadline])
        : AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  );
  if (!res.ok) throw new GeminiHttpError(res.status, model, await res.text());
  return res.json();
}

/**
 * Calls the first model that works, within an optional overall `deadline` (an AbortSignal). A retired, overloaded or slow model moves on to the next candidate;
 * any other failure (e.g. a bad key: 400/401/403) is thrown straight away so it is not hidden by retries.
 */
export async function generate(body, deadline) {
  let lastError;
  for (const model of modelCandidates()) {
    if (deadline?.aborted) break; // out of time: stop trying more models
    try {
      const result = await callModel(model, body, deadline);
      workingModel = model;
      coolingUntil.delete(model);
      return result;
    } catch (e) {
      if (!shouldTryNextModel(e)) throw e;
      coolingUntil.set(model, Date.now() + COOL_DOWN_MS);
      lastError = e;
    }
  }
  throw lastError ?? new Error('Gemini time budget exhausted');
}
