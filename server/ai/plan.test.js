import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { assemble, describeSky, makePlan, runGemini, SYSTEM_RULES } from './plan.js';
import { resetModelCache } from './client.js';
import { planMember } from '../planner.js';
import {
  failure,
  geminiCall,
  geminiText,
  kid,
  mockFetch,
  syntheticSnapshot,
} from '../testing/fixtures.js';

const snapshot = syntheticSnapshot();
const plans = { k: planMember(kid, snapshot) };
const run = (parsed, toolResults = [], source = 'gemini') =>
  assemble({ parsed, toolResults, members: [kid], plans, snapshot, source });
const card = (extra) => ({ cards: [{ member_id: 'k', risk: 'low', tips: [], ...extra }] });

beforeEach(() => {
  resetModelCache();
  process.env.GEMINI_API_KEY = 'test-key';
  delete process.env.GEMINI_MODEL;
});
afterEach(() => vi.unstubAllGlobals());

describe('assemble: the number guard', () => {
  it('drops tips with invented numbers and falls back to rule-based tips', () => {
    const out = run(
      card({
        headline: 'Cut smoke by 73%',
        risk: 'high',
        tips: [{ text: 'Reduces risk by 73%', physics: 'Magic' }],
      }),
    );
    expect(out.guard.removedTips).toBe(1);
    expect(out.cards[0].headline).toBeNull();
    expect(out.cards[0].tipsSource).toBe('rules');
    expect(out.cards[0].tips.length).toBeGreaterThan(0);
  });

  it('keeps tips whose numbers came from a tool', () => {
    const hour = plans.k.recommended.startHour;
    const out = run(
      card({ tips: [{ text: `Play at ${hour}:00`, physics: 'Deeper mixing layer dilutes smog' }] }),
      [{ result: { startHour: hour } }],
    );
    expect(out.cards[0].tipsSource).toBe('gemini');
    expect(out.guard.removedTips).toBe(0);
  });

  it('drops tips that are missing their physics reason', () => {
    const out = run(card({ tips: [{ text: 'Stay in', physics: '' }] }));
    expect(out.cards[0].tipsSource).toBe('rules');
  });

  it('catches numbers spelled out as words', () => {
    const out = run(card({ tips: [{ text: 'Cuts it by forty percent', physics: 'Mixing' }] }));
    expect(out.guard.removedTips).toBe(1);
  });

  it('keeps at most three tips', () => {
    const tips = ['a', 'b', 'c', 'd'].map((x) => ({ text: `Tip ${x}`, physics: 'Because' }));
    expect(run(card({ tips })).cards[0].tips).toHaveLength(3);
  });

  it('always uses the planner for dose and cigarette figures', () => {
    const out = run(card({ tips: [{ text: 'Go later', physics: 'Mixing' }] }));
    expect(out.cards[0].numbers.cigarettesSaved).toBe(plans.k.cigarettesSaved);
    expect(out.cards[0].numbers.doseSavedUg).toBe(plans.k.doseSavedUg);
  });

  it('drops a summary containing an invented number but keeps a clean one', () => {
    expect(run({ ...card(), summary: 'Smog is 999 today' }).summary).toBeNull();
    expect(run({ ...card(), summary: 'Smog is heavy today' }).summary).toBe('Smog is heavy today');
  });
});

describe('assemble: risk level', () => {
  it('trusts a valid model label', () => {
    expect(run(card({ risk: 'moderate' })).cards[0].risk).toBe('moderate');
  });
  it('derives a level from PM2.5 when the label is missing or invalid', () => {
    const levelFor = (pm25) =>
      assemble({
        parsed: { cards: [{ member_id: 'k', risk: 'extreme', tips: [] }] },
        toolResults: [],
        members: [kid],
        plans: { k: { ...plans.k, baseline: { ...plans.k.baseline, meanPm25: pm25 } } },
        snapshot,
        source: 'gemini',
      }).cards[0].risk;
    expect(levelFor(150)).toBe('high');
    expect(levelFor(90)).toBe('moderate');
    expect(levelFor(20)).toBe('low');
  });
});

describe('runGemini: the function-calling loop', () => {
  const final =
    '{"summary":"ok","cards":[{"member_id":"k","headline":"h","risk":"low","tips":[]}]}';

  it('runs requested tools, feeds results back and parses the JSON answer', async () => {
    const bodies = [];
    const replies = [
      geminiCall('get_member_plan', { member_id: 'k' }),
      geminiText(`\`\`\`json\n${final}\n\`\`\``),
    ];
    mockFetch(async (_url, options) => {
      bodies.push(JSON.parse(options.body));
      return replies.shift();
    });
    const out = await runGemini({ snapshot, members: [kid], plans, lang: 'hi' });
    expect(out.parsed.cards[0].member_id).toBe('k');
    expect(out.toolResults[0].result.doseSavedUg).toBeGreaterThan(0);
    expect(bodies[0].systemInstruction.parts[0].text).toContain('Hindi');
    expect(bodies[1].contents.at(-1).parts[0].functionResponse.name).toBe('get_member_plan');
  });

  it('reports a tool error back to the model instead of crashing', async () => {
    const replies = [geminiCall('get_member_plan', { member_id: 'ghost' }), geminiText(final)];
    mockFetch(async () => replies.shift());
    const out = await runGemini({ snapshot, members: [kid], plans, lang: 'en' });
    expect(out.toolResults[0].error).toMatch(/Unknown member_id/);
  });

  it('asks again when the reply is not the JSON plan', async () => {
    const replies = [geminiText('Sure, here you go!'), geminiText(final)];
    const fetch = mockFetch(async () => replies.shift());
    const out = await runGemini({ snapshot, members: [kid], plans, lang: 'en' });
    expect(out.parsed.summary).toBe('ok');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up if the model never finishes', async () => {
    mockFetch(async () => geminiCall('get_smoke', {}));
    await expect(runGemini({ snapshot, members: [kid], plans, lang: 'en' })).rejects.toThrow(
      /step limit/,
    );
  });

  it('writes the guard rules into the system prompt', () => {
    expect(SYSTEM_RULES('en')).toMatch(/NEVER state a number/);
    expect(SYSTEM_RULES('pa')).toContain('Punjabi');
  });
});

describe('makePlan', () => {
  it('uses rule-based tips, with a note, when no Gemini key is configured', async () => {
    delete process.env.GEMINI_API_KEY;
    const out = await makePlan({ snapshot, members: [kid], lang: 'en' });
    expect(out.source).toBe('rules');
    expect(out.note).toMatch(/GEMINI_API_KEY/);
    expect(out.cards[0].tips.length).toBeGreaterThan(0);
  });

  it('falls back to rule-based tips when Gemini fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch(async () => failure(500, 'boom'));
    const out = await makePlan({ snapshot, members: [kid], lang: 'en' });
    expect(out.source).toBe('rules');
    expect(out.note).toMatch(/AI unavailable/);
  });

  it('returns Gemini advice when it succeeds', async () => {
    mockFetch(async () =>
      geminiText(
        '{"summary":"Stay in","cards":[{"member_id":"k","headline":"Plan","risk":"high","tips":[{"text":"Wait for the afternoon","physics":"The mixing layer deepens"}]}]}',
      ),
    );
    const out = await makePlan({ snapshot, members: [kid], lang: 'en' });
    expect(out.source).toBe('gemini');
    expect(out.cards[0].tipsSource).toBe('gemini');
    expect(out.summary).toBe('Stay in');
  });
});

describe('describeSky', () => {
  const photo = { imageBase64: 'abc', lang: 'en', hazeLabel: 'hazy' };

  it('explains when Gemini is not configured', async () => {
    delete process.env.GEMINI_API_KEY;
    expect((await describeSky(photo)).note).toMatch(/not set/);
  });

  it('describes the sky and strips any digits the model adds', async () => {
    const fetch = mockFetch(async () => geminiText('A grey sky with 3 layers of haze.'));
    const out = await describeSky(photo);
    expect(out.text).not.toMatch(/\d/);
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.contents[0].parts[0].inlineData.data).toBe('abc');
  });
});
