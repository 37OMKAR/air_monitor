import { describe, it, expect, vi, afterEach } from 'vitest';
import { planMember, ruleTips } from './planner.js';
import { assemble, runGemini, makePlan } from './gemini.js';
import { sanitizeMembers, app } from './index.js';
import { ventilationStrip } from '../src/logic/trap.js';

// Synthetic 3-day snapshot: smoggy dawn/night, clean afternoon.
function snap() {
  const hours = [];
  for (let d = 0; d < 3; d++)
    for (let h = 0; h < 24; h++) {
      const aft = h >= 12 && h <= 17;
      hours.push({
        time: `2026-11-${String(28 + d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00`.replace(
          '-11-30',
          '-11-30',
        ),
        pm25c: aft ? 60 : 220,
        pm25: aft ? 60 : 220,
        blh: aft ? 1800 : 150,
        wind: aft ? 18 : 3,
        w850: 20,
        d850: 315,
      });
    }
  const strip = ventilationStrip(hours);
  hours.forEach((h, i) =>
    Object.assign(h, { vi: strip[i].vi, trapped: strip[i].trapped, level: strip[i].level }),
  );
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
const kid = {
  id: 'k',
  name: 'Aarav',
  age: 8,
  activity: 'moderate',
  startHour: 7,
  durationH: 2,
  homePlace: 'indoor_closed',
};

describe('planner', () => {
  it('moves the outdoor window to the clean afternoon and saves dose', () => {
    const p = planMember(kid, snap());
    expect(p.baseline.startHour).toBe(7);
    expect(p.recommended.startHour).toBeGreaterThanOrEqual(12);
    expect(p.recommended.startHour).toBeLessThanOrEqual(16);
    expect(p.doseSavedUg).toBeGreaterThan(0);
    expect(p.cigarettesSaved).toBeCloseTo(p.doseSavedUg / 352, 9);
    expect(p.changed).toBe(true);
    expect(p.indoorSaved.doseSavedUg).toBeGreaterThan(0);
  });
  it('respects child hour limits (6–19)', () => {
    const p = planMember(kid, snap());
    expect(p.recommended.startHour + 2).toBeLessThanOrEqual(20);
  });
});

describe('assemble guard', () => {
  const s = snap();
  const plans = { k: planMember(kid, s) };
  it('drops tips with invented numbers and falls back to rules', () => {
    const parsed = {
      cards: [
        {
          member_id: 'k',
          headline: 'Cut smoke by 73%',
          risk: 'high',
          tips: [{ text: 'Reduces risk by 73%', physics: 'Magic' }],
        },
      ],
    };
    const out = assemble({
      parsed,
      toolResults: [],
      members: [kid],
      plans,
      snapshot: s,
      source: 'gemini',
    });
    expect(out.guard.removedTips).toBe(1);
    expect(out.cards[0].headline).toBeNull();
    expect(out.cards[0].tipsSource).toBe('rules');
    expect(out.cards[0].numbers.cigarettesSaved).toBe(plans.k.cigarettesSaved);
  });
  it('keeps tips whose numbers come from tools', () => {
    const h = plans.k.recommended.startHour;
    const parsed = {
      cards: [
        {
          member_id: 'k',
          risk: 'low',
          tips: [{ text: `Play at ${h}:00`, physics: 'Deeper mixing layer dilutes smog' }],
        },
      ],
    };
    const out = assemble({
      parsed,
      toolResults: [{ result: { startHour: h } }],
      members: [kid],
      plans,
      snapshot: s,
      source: 'gemini',
    });
    expect(out.cards[0].tipsSource).toBe('gemini');
  });
});

describe('gemini function-calling loop (mocked)', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('executes tools and returns parsed JSON', async () => {
    process.env.GEMINI_API_KEY = 'test';
    const s = snap(),
      plans = { k: planMember(kid, s) };
    const replies = [
      {
        candidates: [
          {
            content: {
              role: 'model',
              parts: [{ functionCall: { name: 'get_member_plan', args: { member_id: 'k' } } }],
            },
          },
        ],
      },
      {
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  text: '```json\n{"summary":"ok","cards":[{"member_id":"k","headline":"h","risk":"low","tips":[]}]}\n```',
                },
              ],
            },
          },
        ],
      },
    ];
    const seen = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_u, o) => {
        seen.push(JSON.parse(o.body));
        return { ok: true, json: async () => replies.shift() };
      }),
    );
    const out = await runGemini({ snapshot: s, members: [kid], plans, lang: 'hi' });
    expect(out.parsed.cards[0].member_id).toBe('k');
    expect(out.toolResults[0].result.doseSavedUg).toBeGreaterThan(0);
    expect(seen[0].systemInstruction.parts[0].text).toContain('Hindi');
    expect(seen[0].tools[0].functionDeclarations.length).toBeGreaterThan(4);
    expect(seen[1].contents.at(-1).parts[0].functionResponse.name).toBe('get_member_plan');
  });
  it('falls back to rules when Gemini errors', async () => {
    process.env.GEMINI_API_KEY = 'test';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, text: async () => 'boom' })),
    );
    const out = await makePlan({ snapshot: snap(), members: [kid], lang: 'en' });
    expect(out.source).toBe('rules');
    expect(out.cards[0].tips.length).toBeGreaterThan(0);
  });
});

describe('http', () => {
  it('sanitizes members', () => {
    expect(sanitizeMembers([])).toBeNull();
    expect(
      sanitizeMembers([{ age: 'x', activity: 'rest', startHour: 1, durationH: 1 }]),
    ).toBeNull();
    expect(
      sanitizeMembers([
        { id: 'a', name: 'A', age: 30, activity: 'light', startHour: 7, durationH: 1 },
      ])[0].homePlace,
    ).toBe('indoor_closed');
  });
  it('validates endpoints', async () => {
    const srv = app.listen(0);
    const port = srv.address().port;
    try {
      expect((await fetch(`http://127.0.0.1:${port}/healthz`)).status).toBe(200);
      expect((await fetch(`http://127.0.0.1:${port}/api/snapshot?lat=abc&lon=1`)).status).toBe(400);
      const r = await fetch(`http://127.0.0.1:${port}/api/plan`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lat: 1, lon: 1, members: [] }),
      });
      expect(r.status).toBe(400);
    } finally {
      srv.close();
    }
  });
});

describe('Gemini model fallback', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('skips a retired model (404) and uses the next one, then remembers it', async () => {
    const { resetModelCache, runGemini } = await import('./gemini.js');
    resetModelCache();
    process.env.GEMINI_API_KEY = 'test';
    process.env.GEMINI_MODEL = 'gemini-2.5-flash';
    const s = snap(),
      plans = { k: planMember(kid, s) };
    const urls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (u) => {
        urls.push(u);
        if (urls.length === 1) return { ok: false, status: 404, text: async () => 'model retired' };
        return {
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: {
                  role: 'model',
                  parts: [
                    {
                      text: '{"summary":"s","cards":[{"member_id":"k","headline":"h","risk":"low","tips":[]}]}',
                    },
                  ],
                },
              },
            ],
          }),
        };
      }),
    );
    const out = await runGemini({ snapshot: s, members: [kid], plans, lang: 'en' });
    expect(out.parsed.cards[0].member_id).toBe('k');
    expect(urls[0]).toContain('gemini-2.5-flash:generateContent');
    expect(urls[1]).toContain('gemini-3.5-flash-lite');
    urls.length = 0;
    await runGemini({ snapshot: s, members: [kid], plans, lang: 'en' });
    expect(urls[0]).toContain('gemini-3.5-flash-lite'); // remembered
    delete process.env.GEMINI_MODEL;
  });
  it('falls back when a model is overloaded (503) or times out', async () => {
    const { resetModelCache, runGemini } = await import('./gemini.js');
    resetModelCache();
    process.env.GEMINI_API_KEY = 'test';
    delete process.env.GEMINI_MODEL;
    const s = snap(),
      plans = { k: planMember(kid, s) };
    let n = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        n++;
        if (n === 1) return { ok: false, status: 503, text: async () => 'overloaded' };
        if (n === 2) {
          const e = new Error('t');
          e.name = 'TimeoutError';
          throw e;
        }
        return {
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: {
                  role: 'model',
                  parts: [{ text: '{"cards":[{"member_id":"k","tips":[]}]}' }],
                },
              },
            ],
          }),
        };
      }),
    );
    const out = await runGemini({ snapshot: s, members: [kid], plans, lang: 'en' });
    expect(out.parsed.cards[0].member_id).toBe('k');
    expect(n).toBe(3);
  });
  it('does not mask real errors (e.g. 403) by cycling models', async () => {
    const { resetModelCache, runGemini } = await import('./gemini.js');
    resetModelCache();
    process.env.GEMINI_API_KEY = 'bad';
    const calls = vi.fn(async () => ({ ok: false, status: 403, text: async () => 'forbidden' }));
    vi.stubGlobal('fetch', calls);
    await expect(
      runGemini({
        snapshot: snap(),
        members: [kid],
        plans: { k: planMember(kid, snap()) },
        lang: 'en',
      }),
    ).rejects.toThrow(/403/);
    expect(calls).toHaveBeenCalledTimes(1);
  });
});

describe('Gemini model cool-down', () => {
  it('moves a failed model to the back so later calls try healthy ones first', async () => {
    const { resetModelCache, generate, modelCandidates } = await import('./ai/client.js');
    resetModelCache();
    process.env.GEMINI_API_KEY = 'test';
    delete process.env.GEMINI_MODEL;
    const first = modelCandidates()[0];
    let n = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ++n === 1
          ? { ok: false, status: 503, text: async () => 'overloaded' }
          : { ok: true, json: async () => ({ candidates: [] }) },
      ),
    );
    await generate({ contents: [] });
    expect(modelCandidates().at(-1)).toBe(first);
    vi.unstubAllGlobals();
    resetModelCache();
  });
});

describe('Gemini time budget', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('gives up without calling any model once the overall deadline has passed', async () => {
    const { generate } = await import('./ai/client.js');
    process.env.GEMINI_API_KEY = 'test';
    const calls = vi.fn();
    vi.stubGlobal('fetch', calls);
    const expired = AbortSignal.abort();
    await expect(generate({ contents: [] }, expired)).rejects.toThrow(/budget/);
    expect(calls).not.toHaveBeenCalled();
  });
});

describe('rule-based tip wording', () => {
  it('uses the singular for one hour', () => {
    const s = snap();
    s.smoke = { label: 'At least 3 fires upwind within 400 km', count: 3, etaHours: 1.2 };
    const tips = ruleTips(planMember(kid, s), s);
    const smoke = tips.find((t) => /smoke may arrive/.test(t.text));
    expect(smoke.text).toMatch(/about 1 hour\./);
  });
});
