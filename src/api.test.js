// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { getPlan, getSnapshot, postSky } from './api.js';

const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const stub = (response) => {
  const fn = vi.fn(async () => response);
  vi.stubGlobal('fetch', fn);
  return fn;
};

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.pushState({}, '', '/');
});

describe('getSnapshot', () => {
  it('requests the coordinates', async () => {
    const fetch = stub(reply({ ok: 1 }));
    expect(await getSnapshot(30.9, 75.85, false)).toEqual({ ok: 1 });
    expect(fetch.mock.calls[0][0]).toBe('/api/snapshot?lat=30.9&lon=75.85');
  });
  it('adds demo mode, and the pinned hour from the page address', async () => {
    window.history.pushState({}, '', '/?demo=1&hour=15');
    const fetch = stub(reply({}));
    await getSnapshot(28.6, 77.2, true);
    expect(fetch.mock.calls[0][0]).toBe('/api/snapshot?lat=28.6&lon=77.2&demo=1&hour=15');
  });
  it('ignores the pinned hour outside demo mode', async () => {
    window.history.pushState({}, '', '/?hour=15');
    const fetch = stub(reply({}));
    await getSnapshot(1, 2, false);
    expect(fetch.mock.calls[0][0]).not.toContain('hour');
  });
  it('throws the server message on failure', async () => {
    stub(reply({ error: 'open-meteo.com → HTTP 502' }, 502));
    await expect(getSnapshot(1, 2)).rejects.toThrow('open-meteo.com → HTTP 502');
  });
  it('falls back to the HTTP status when the error body is not JSON', async () => {
    stub({ ok: false, status: 500, json: async () => Promise.reject(new Error('html')) });
    await expect(getSnapshot(1, 2)).rejects.toThrow('HTTP 500');
  });
});

describe('POST helpers', () => {
  it.each([
    ['getPlan', getPlan, '/api/plan'],
    ['postSky', postSky, '/api/sky'],
  ])('%s sends JSON to %s', async (_name, fn, path) => {
    const fetch = stub(reply({ done: true }));
    expect(await fn({ a: 1 })).toEqual({ done: true });
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe(path);
    expect(options.method).toBe('POST');
    expect(options.headers['content-type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual({ a: 1 });
  });
  it('surfaces a rejected request', async () => {
    stub(reply({ error: 'Invalid lat/lon/members' }, 400));
    await expect(getPlan({})).rejects.toThrow('Invalid lat/lon/members');
  });
});
