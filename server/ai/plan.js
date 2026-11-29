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

const RISK_LEVELS = new Set(['low', 'moderate', 'high']);
const HIGH_PM25 = 120;
const MODERATE_PM25 = 60;
const MAX_TIPS = 3;

/** Every number the model may repeat: tool results, the deterministic plans and the family's own inputs. */
const allowedNumbers = ({ toolResults, plans, members }) =>
  allowedFromTools([
    toolResults,
    plans,
    members.map((m) => ({ age: m.age, d: m.durationH, s: m.startHour })),
  ]);

/** The model's own risk label when valid, otherwise a level derived from the usual window's PM2.5. */
function riskFor(modelRisk, plan) {
  if (RISK_LEVELS.has(modelRisk)) return modelRisk;
  const pm25 = plan.baseline?.meanPm25;
  if (pm25 > HIGH_PM25) return 'high';
  return pm25 > MODERATE_PM25 ? 'moderate' : 'low';
}

/** Keeps complete tips whose numbers all came from tools; reports how many were dropped. */
function vetTips(tips = [], allowed) {
  let removed = 0;
  const kept = tips.filter((tip) => {
    const invented = unverifiedNumbers(`${tip.text} ${tip.physics}`, allowed).length > 0;
    if (invented) removed += 1;
    return tip.text && tip.physics && !invented;
  });
  return { tips: kept.slice(0, MAX_TIPS), removed };
}

const windowSummary = (w) =>
  w && {
    startHour: w.startHour,
    endHour: w.endHour,
    doseUg: w.doseUg,
    cigarettes: w.cigarettes,
    meanPm25: w.meanPm25,
  };

/** Dose and cigarette figures always come from the planner, never from model text. */
const planNumbers = (plan) => ({
  baseline: windowSummary(plan.baseline),
  recommended: windowSummary(plan.recommended),
  doseSavedUg: plan.doseSavedUg,
  cigarettesSaved: plan.cigarettesSaved,
  changed: plan.changed,
  indoorSavedUg: plan.indoorSaved?.doseSavedUg ?? null,
  indoorCigarettesSaved: plan.indoorSaved?.cigarettesSaved ?? null,
});

function buildCard({ member, modelCard = {}, plan, allowed, snapshot, source }) {
  const { tips, removed } = vetTips(modelCard.tips, allowed);
  const headlineOk =
    Boolean(modelCard.headline) && unverifiedNumbers(modelCard.headline, allowed).length === 0;
  const useRules = tips.length === 0;
  const card = {
    member_id: member.id,
    name: member.name,
    age: member.age,
    headline: headlineOk ? modelCard.headline : null,
    risk: riskFor(modelCard.risk, plan),
    tips: useRules ? ruleTips(plan, snapshot) : tips,
    tipsSource: useRules ? 'rules' : source,
    numbers: planNumbers(plan),
  };
  return { card, removed };
}

/** Enforces the "no un-tooled numbers" rule on model output and attaches the deterministic numbers. */
export function assemble({ parsed, toolResults, members, plans, snapshot, source }) {
  const allowed = allowedNumbers({ toolResults, plans, members });
  const built = members.map((member) =>
    buildCard({
      member,
      modelCard: parsed?.cards?.find((c) => c.member_id === member.id),
      plan: plans[member.id],
      allowed,
      snapshot,
      source,
    }),
  );
  const summaryOk = parsed?.summary && unverifiedNumbers(parsed.summary, allowed).length === 0;
  return {
    summary: summaryOk ? parsed.summary : null,
    cards: built.map((b) => b.card),
    guard: { removedTips: built.reduce((sum, b) => sum + b.removed, 0) },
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

const skyInstruction = (lang, hazeLabel) =>
  `You describe a sky/skyline photo for a family air-quality app. Reply in ${LANG_NAME[lang] || 'English'} in 2 short sentences: visibility, sky colour, visible haze or smoke layers. Do not state any numbers except the haze label provided ("${hazeLabel}"). No medical advice. Do not claim an exact air quality value.`;

const stripNumbers = (text) => text.replace(/\d+(?:[.,]\d+)?/g, '').replace(/\s{2,}/g, ' ');

export async function describeSky({ imageBase64, mime = 'image/jpeg', lang, hazeLabel }) {
  if (!process.env.GEMINI_API_KEY) return { text: null, note: 'GEMINI_API_KEY not set' };
  const res = await generate({
    systemInstruction: { parts: [{ text: skyInstruction(lang, hazeLabel) }] },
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
  const parts = res.candidates?.[0]?.content?.parts || [];
  const text = parts
    .map((p) => p.text || '')
    .join('')
    .trim();
  return { text: stripNumbers(text) };
}
