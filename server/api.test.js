import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./snapshot.js', async (importOriginal) => ({
  ...(await importOriginal()),
  cachedSnapshot: vi.fn(),
}));
vi.mock('./ai/plan.js', async (importOriginal) => ({
  ...(await importOriginal()),
  makePlan: vi.fn(),
  describeSky: vi.fn(),
}));

const { cachedSnapshot } = await import('./snapshot.js');
const { makePlan, describeSky } = await import('./ai/plan.js');
const { call } = await import('./testing/http.js');

const member = { id: 'a', name: 'Asha', age: 30, activity: 'light', startHour: 7, durationH: 1 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('GET /healthz', () => {
  it('answers ok', async () => {
    const res = await call('/healthz');
    expect(res.json).toEqual({ ok: true });
  });
});

describe('GET /api/snapshot', () => {
  it.each([['lat=abc&lon=1'], ['lat=1'], ['lat=91&lon=0'], ['lat=0&lon=181']])(
    'rejects %s',
    async (qs) => {
      const res = await call(`/api/snapshot?${qs}`);
      expect(res.status).toBe(400);
      expect(res.json.error).toMatch(/lat\/lon/);
    },
  );

  it('serves the synthetic demo scenario without touching any live service', async () => {
    const res = await call('/api/snapshot?lat=28.61&lon=77.21&demo=1&hour=15');
    expect(res.status).toBe(200);
    expect(res.json.meta.demo).toBe(true);
    expect(res.json.hours[res.json.nowIndex].time).toMatch(/T15:00$/);
    expect(cachedSnapshot).not.toHaveBeenCalled();
  });

  it('returns the live snapshot for the validated coordinates', async () => {
    cachedSnapshot.mockResolvedValue({ meta: { demo: false }, hours: [] });
    const res = await call('/api/snapshot?lat=30.9&lon=75.85');
    expect(res.status).toBe(200);
    expect(cachedSnapshot).toHaveBeenCalledWith(30.9, 75.85);
  });

  it('answers 502 with the reason when a data source fails', async () => {
    cachedSnapshot.mockRejectedValue(new Error('open-meteo.com → HTTP 502'));
    const res = await call('/api/snapshot?lat=30.9&lon=75.85');
    expect(res.status).toBe(502);
    expect(res.json.error).toMatch(/open-meteo/);
  });
});

describe('POST /api/plan', () => {
  it.each([
    ['no members', { lat: 1, lon: 1, members: [] }],
    ['bad coordinates', { lat: 'x', lon: 1, members: [member] }],
    ['a bad member', { lat: 1, lon: 1, members: [{ ...member, age: -5 }] }],
    ['no body fields', {}],
  ])('rejects %s', async (_name, json) => {
    expect((await call('/api/plan', { json })).status).toBe(400);
    expect(makePlan).not.toHaveBeenCalled();
  });

  it('plans with the live snapshot, sanitised members and the chosen language', async () => {
    cachedSnapshot.mockResolvedValue({ meta: { demo: false } });
    makePlan.mockResolvedValue({ cards: [], source: 'rules' });
    const res = await call('/api/plan', {
      json: { lat: 30.9, lon: 75.85, lang: 'hi', members: [member] },
    });
    expect(res.status).toBe(200);
    const args = makePlan.mock.calls[0][0];
    expect(args.lang).toBe('hi');
    expect(args.members[0]).toMatchObject({ id: 'a', age: 30, homePlace: 'indoor_closed' });
    expect(cachedSnapshot).toHaveBeenCalledWith(30.9, 75.85);
  });

  it('uses the demo scenario when asked, and falls back to English for unknown languages', async () => {
    makePlan.mockResolvedValue({ cards: [] });
    await call('/api/plan', {
      json: { lat: 28.6, lon: 77.2, lang: 'xx', demo: true, members: [member] },
    });
    const args = makePlan.mock.calls[0][0];
    expect(args.snapshot.meta.demo).toBe(true);
    expect(args.lang).toBe('en');
    expect(cachedSnapshot).not.toHaveBeenCalled();
  });

  it('answers 502 when planning fails outright', async () => {
    cachedSnapshot.mockRejectedValue(new Error('down'));
    const res = await call('/api/plan', { json: { lat: 1, lon: 1, members: [member] } });
    expect(res.status).toBe(502);
  });
});

describe('POST /api/sky', () => {
  it.each([
    ['missing', {}],
    ['not a string', { imageBase64: 42 }],
  ])('rejects an image that is %s', async (_n, json) => {
    expect((await call('/api/sky', { json })).status).toBe(400);
  });

  it('rejects an oversized image', async () => {
    const res = await call('/api/sky', { json: { imageBase64: 'a'.repeat(3_000_001) } });
    expect(res.status).toBe(400);
    expect(res.json.error).toMatch(/too large/);
  });

  it('passes a cleaned request to the describer', async () => {
    describeSky.mockResolvedValue({ text: 'A hazy sky.' });
    const res = await call('/api/sky', {
      json: { imageBase64: 'abc', mime: 'application/evil', lang: 'zz', hazeLabel: 'x'.repeat(50) },
    });
    expect(res.json.text).toBe('A hazy sky.');
    const args = describeSky.mock.calls[0][0];
    expect(args).toMatchObject({ mime: 'image/jpeg', lang: 'en' });
    expect(args.hazeLabel).toHaveLength(20);
  });

  it('answers 502 when the description fails', async () => {
    describeSky.mockRejectedValue(new Error('Gemini HTTP 503'));
    const res = await call('/api/sky', { json: { imageBase64: 'abc' } });
    expect(res.status).toBe(502);
  });
});
