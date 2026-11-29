import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { MODEL_FALLBACKS, generate, modelCandidates, resetModelCache } from './client.js';
import { failure, jsonResponse, mockFetch, timeoutError } from '../testing/fixtures.js';

const ok = () => jsonResponse({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] });

beforeEach(() => {
  resetModelCache();
  process.env.GEMINI_API_KEY = 'test-key';
  delete process.env.GEMINI_MODEL;
});
afterEach(() => vi.unstubAllGlobals());

describe('modelCandidates', () => {
  it('lists the configured model first, then the fallbacks, without duplicates', () => {
    process.env.GEMINI_MODEL = 'my-model';
    const list = modelCandidates();
    expect(list[0]).toBe('my-model');
    expect(list.slice(1)).toEqual(MODEL_FALLBACKS);
    process.env.GEMINI_MODEL = MODEL_FALLBACKS[1];
    expect(new Set(modelCandidates()).size).toBe(modelCandidates().length);
  });
});

describe('generate', () => {
  it('sends the key as a header (never in the URL) and returns the parsed reply', async () => {
    const fetch = mockFetch(async () => ok());
    const result = await generate({ contents: [] });
    expect(result.candidates[0].content.parts[0].text).toBe('ok');
    const [url, options] = fetch.mock.calls[0];
    expect(url).not.toContain('test-key');
    expect(options.headers['x-goog-api-key']).toBe('test-key');
  });

  it('skips a retired model (404) and then remembers the one that worked', async () => {
    process.env.GEMINI_MODEL = 'retired-model';
    const urls = [];
    mockFetch(async (url) => {
      urls.push(url);
      return urls.length === 1 ? failure(404, 'no longer available') : ok();
    });
    await generate({ contents: [] });
    expect(urls[0]).toContain('retired-model');
    expect(urls[1]).toContain(MODEL_FALLBACKS[0]);
    urls.length = 0;
    await generate({ contents: [] });
    expect(urls[0]).toContain(MODEL_FALLBACKS[0]);
  });

  it.each([429, 500, 503])('moves on after HTTP %i', async (status) => {
    let calls = 0;
    mockFetch(async () => (++calls === 1 ? failure(status) : ok()));
    await generate({ contents: [] });
    expect(calls).toBe(2);
  });

  it('moves on after a timeout', async () => {
    let calls = 0;
    mockFetch(async () => {
      if (++calls === 1) throw timeoutError();
      return ok();
    });
    await generate({ contents: [] });
    expect(calls).toBe(2);
  });

  it('does not hide a bad key (403) by trying other models', async () => {
    const fetch = mockFetch(async () => failure(403, 'forbidden'));
    await expect(generate({ contents: [] })).rejects.toThrow(/403/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('throws the last error when every model fails', async () => {
    const fetch = mockFetch(async () => failure(503, 'busy'));
    await expect(generate({ contents: [] })).rejects.toThrow(/503/);
    expect(fetch).toHaveBeenCalledTimes(MODEL_FALLBACKS.length);
  });

  it('puts a failed model at the back for a while (cool-down)', async () => {
    const first = modelCandidates()[0];
    let calls = 0;
    mockFetch(async () => (++calls === 1 ? failure(503) : ok()));
    await generate({ contents: [] });
    expect(modelCandidates().at(-1)).toBe(first);
  });

  it('gives up without calling any model once the time budget is spent', async () => {
    const fetch = mockFetch(async () => ok());
    await expect(generate({ contents: [] }, AbortSignal.abort())).rejects.toThrow(/budget/);
    expect(fetch).not.toHaveBeenCalled();
  });
});
