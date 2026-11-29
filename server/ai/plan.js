import { allowedFromTools, unverifiedNumbers } from '../../src/logic/guard.js';
import { planMember, ruleTips } from '../planner.js';
import { TOTAL_BUDGET_MS, generate } from './client.js';
import { TOOLS, makeToolRunner } from './tools.js';

const LANG_NAME = {
  en: 'English',
  hi: 'Hindi (Devanagari)',
  mr: 'Marathi (Devanagari)',
  pa: 'Punjabi (Gurmukhi)',
};

export const SYSTEM_RULES = (lang) => `You are Saans, a family air-quality coach.
RULES:
1. NEVER state a number that was not returned by a tool in this conversation. Always call tools first and copy tool numbers exactly, written as digits (14, not fourteen). If you have no tool value, state no quantity at all, neither as digits nor spelled out; describe it qualitatively instead (for example "much cleaner").
2. Every tip has ONE short line of physics reason (why it works), e.g. boundary-layer depth, wind dilution, filtration, smoke transport.
3. No medical diagnosis, no drug or treatment advice. You may say who is more sensitive in general terms only.
4. Reply in ${LANG_NAME[lang] || LANG_NAME.en}. Keep sentences short and kind; readers may be grandparents.
5. Output FINAL answer as JSON only (no markdown fences) with this shape:
{"summary": string, "cards": [{"member_id": string, "headline": string, "risk": "low"|"moderate"|"high", "tips": [{"text": string, "physics": string}]}]}
Give 2-3 tips per member. One card per member_id provided.`;

const parseJson = (t) => {
  const m = t.replace(/```json|```/g, '').match(/\{[\s\S]*\}/);
  return m ? JSON.parse(m[0]) : null;
};

/** Gemini function-calling loop. Returns { parsed, toolResults }. */
export async function runGemini({ snapshot, members, plans, lang }) {
  const run = makeToolRunner({ snapshot, members, plans });
  const toolResults = [];
  const contents = [
    {
      role: 'user',
      parts: [
        {
          text: `Family: ${JSON.stringify(members.map((m) => ({ member_id: m.id, name: m.name, age: m.age, usual_outdoor_activity: m.activity })))}.\nCall tools for each member (get_member_plan at minimum), plus get_ventilation and get_smoke, then give the JSON plan.`,
        },
      ],
    },
  ];
  const deadline = AbortSignal.timeout(TOTAL_BUDGET_MS);
  for (let step = 0; step < 10; step++) {
    const res = await generate(
      {
        systemInstruction: { parts: [{ text: SYSTEM_RULES(lang) }] },
        contents,
        tools: TOOLS,
        generationConfig: { temperature: 0.3 },
      },
      deadline,
    );
    const content = res.candidates?.[0]?.content;
    if (!content) throw new Error('Gemini returned no content');
    contents.push(content);
    const calls = (content.parts || []).filter((p) => p.functionCall);
    if (!calls.length) {
      const text = (content.parts || []).map((p) => p.text || '').join('');
      const parsed = parseJson(text);
      if (parsed?.cards) return { parsed, toolResults };
      contents.push({
        role: 'user',
        parts: [{ text: 'Return ONLY the JSON object described in the rules.' }],
      });
      continue;
    }
    const parts = calls.map(({ functionCall: { name, args } }) => {
      let response;
      try {
        response = { result: run[name](args || {}) };
      } catch (e) {
        response = { error: String(e.message) };
      }
      toolResults.push(response);
      return { functionResponse: { name, response } };
    });
    contents.push({ role: 'user', parts });
  }
  throw new Error('Gemini did not finish within step limit');
}

const RISK = new Set(['low', 'moderate', 'high']);
/** Enforce the "no un-tooled numbers" rule on model output; attach deterministic numbers. */
export function assemble({ parsed, toolResults, members, plans, snapshot, source }) {
  const allowed = allowedFromTools([
    toolResults,
    plans,
    members.map((m) => ({ age: m.age, d: m.durationH, s: m.startHour })),
  ]);
  let removed = 0;
  const cards = members.map((m) => {
    const c = parsed?.cards?.find((x) => x.member_id === m.id) || {};
    const tips = (c.tips || [])
      .filter((t) => {
        const bad = unverifiedNumbers(`${t.text} ${t.physics}`, allowed);
        if (bad.length) removed++;
        return t.text && t.physics && !bad.length;
      })
      .slice(0, 3);
    const headlineBad = c.headline ? unverifiedNumbers(c.headline, allowed).length > 0 : true;
    const p = plans[m.id];
    const fallback = !tips.length;
    return {
      member_id: m.id,
      name: m.name,
      age: m.age,
      headline: headlineBad ? null : c.headline,
      risk: RISK.has(c.risk)
        ? c.risk
        : p.baseline?.meanPm25 > 120
          ? 'high'
          : p.baseline?.meanPm25 > 60
            ? 'moderate'
            : 'low',
      tips: fallback ? ruleTips(p, snapshot) : tips,
      tipsSource: fallback ? 'rules' : source,
      numbers: {
        baseline: p.baseline && {
          startHour: p.baseline.startHour,
          endHour: p.baseline.endHour,
          doseUg: p.baseline.doseUg,
          cigarettes: p.baseline.cigarettes,
          meanPm25: p.baseline.meanPm25,
        },
        recommended: p.recommended && {
          startHour: p.recommended.startHour,
          endHour: p.recommended.endHour,
          doseUg: p.recommended.doseUg,
          cigarettes: p.recommended.cigarettes,
          meanPm25: p.recommended.meanPm25,
        },
        doseSavedUg: p.doseSavedUg,
        cigarettesSaved: p.cigarettesSaved,
        changed: p.changed,
        indoorSavedUg: p.indoorSaved?.doseSavedUg ?? null,
        indoorCigarettesSaved: p.indoorSaved?.cigarettesSaved ?? null,
      },
    };
  });
  return {
    summary:
      parsed?.summary && unverifiedNumbers(parsed.summary, allowed).length === 0
        ? parsed.summary
        : null,
    cards,
    guard: { removedTips: removed },
    source,
  };
}

export async function makePlan({ snapshot, members, lang }) {
  const plans = Object.fromEntries(members.map((m) => [m.id, planMember(m, snapshot)]));
  if (!process.env.GEMINI_API_KEY)
    return {
      ...assemble({ parsed: null, toolResults: [], members, plans, snapshot, source: 'rules' }),
      note: 'GEMINI_API_KEY not set – showing rule-based English tips.',
    };
  try {
    const { parsed, toolResults } = await runGemini({ snapshot, members, plans, lang });
    return assemble({ parsed, toolResults, members, plans, snapshot, source: 'gemini' });
  } catch (e) {
    console.error('Gemini failed:', e.message);
    return {
      ...assemble({ parsed: null, toolResults: [], members, plans, snapshot, source: 'rules' }),
      note: 'AI unavailable right now – showing rule-based English tips.',
    };
  }
}

export async function describeSky({ imageBase64, mime = 'image/jpeg', lang, hazeLabel }) {
  if (!process.env.GEMINI_API_KEY) return { text: null, note: 'GEMINI_API_KEY not set' };
  const res = await generate({
    systemInstruction: {
      parts: [
        {
          text: `You describe a sky/skyline photo for a family air-quality app. Reply in ${LANG_NAME[lang] || 'English'} in 2 short sentences: visibility, sky colour, visible haze or smoke layers. Do not state any numbers except the haze label provided ("${hazeLabel}"). No medical advice. Do not claim an exact air quality value.`,
        },
      ],
    },
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: mime, data: imageBase64 } },
          { text: `On-device haze score label: ${hazeLabel}. Describe what you see.` },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, maxOutputTokens: 200 },
  });
  const text = (res.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();
  return {
    text: unverifiedNumbers(text, new Set()).length
      ? text.replace(/\d+(?:[.,]\d+)?/g, '').replace(/\s{2,}/g, ' ')
      : text,
  };
}
