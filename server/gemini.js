import { allowedFromTools, unverifiedNumbers } from '../src/logic/guard.js';
import { roomEstimate } from '../src/logic/room.js';
import { ledgerFor, choiceIds } from '../src/logic/ledger.js';
import { planMember, windowDose, ruleTips } from './planner.js';
import { hourOfDay } from '../src/logic/trap.js';

const LANG_NAME = { en: 'English', hi: 'Hindi (Devanagari)', mr: 'Marathi (Devanagari)', pa: 'Punjabi (Gurmukhi)' };
// Model names get retired (gemini-2.5-flash is closed to new keys). Try the configured model first, then the
// always-current alias and known fallbacks; remember whichever works so later calls go straight to it.
export const MODEL_FALLBACKS = ['gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-3.5-flash', 'gemini-3.8-flash'];
let workingModel = null;
export const modelCandidates = () => [...new Set([workingModel, process.env.GEMINI_MODEL, ...MODEL_FALLBACKS].filter(Boolean))];
export const resetModelCache = () => { workingModel = null; };

export const SYSTEM_RULES = (lang) => `You are Saans, a family air-quality coach.
RULES:
1. NEVER state a number that was not returned by a tool in this conversation. Always call tools first; copy numbers exactly. If you have no tool value, use words, not digits.
2. Every tip has ONE short line of physics reason (why it works), e.g. boundary-layer depth, wind dilution, filtration, smoke transport.
3. No medical diagnosis, no drug or treatment advice. You may say who is more sensitive in general terms only.
4. Reply in ${LANG_NAME[lang] || LANG_NAME.en}. Keep sentences short and kind; readers may be grandparents.
5. Output FINAL answer as JSON only (no markdown fences) with this shape:
{"summary": string, "cards": [{"member_id": string, "headline": string, "risk": "low"|"moderate"|"high", "tips": [{"text": string, "physics": string}]}]}
Give 2-3 tips per member. One card per member_id provided.`;

const S = (type, description, extra = {}) => ({ type, description, ...extra });
export const TOOLS = [{
  functionDeclarations: [
    { name: 'get_ventilation', description: 'Today\'s ventilation: how many of next 24 h are trapped, current state, and best 2-hour ventilation window.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'get_smoke', description: 'Upwind fire (smoke) risk from satellite detections at 850 hPa wind; counts are lower bounds.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'get_member_plan', description: 'Baseline vs recommended outdoor window for a family member, with dose and cigarette-equivalent saved.', parameters: { type: 'OBJECT', properties: { member_id: S('STRING', 'member id') }, required: ['member_id'] } },
    { name: 'evaluate_window', description: 'Dose (µg) and cigarette equivalent for a member doing an activity at a place for N hours starting at a local hour in the next 24 h.', parameters: { type: 'OBJECT', properties: { member_id: S('STRING', 'member id'), start_hour: S('INTEGER', 'local hour 0-23'), duration_hours: S('INTEGER', 'hours 1-6'), place: S('STRING', 'outdoor|vehicle_open|vehicle_ac|indoor_open|indoor_closed|indoor_purifier'), activity: S('STRING', 'sleep|rest|light|moderate|heavy') }, required: ['member_id', 'start_hour', 'duration_hours', 'place', 'activity'] } },
    { name: 'get_room_estimate', description: 'Indoor/outdoor ratio and time-to-clean for a room.', parameters: { type: 'OBJECT', properties: { ach: S('NUMBER', 'air changes per hour'), cadr_m3h: S('NUMBER', 'purifier clean air delivery rate m3/h'), volume_m3: S('NUMBER', 'room volume') }, required: ['ach', 'volume_m3'] } },
    { name: 'get_ledger', description: `Emit-vs-breathe for a trip. choice one of: ${choiceIds().join(', ')}.`, parameters: { type: 'OBJECT', properties: { choice: S('STRING', 'travel choice'), km: S('NUMBER', 'distance km'), age: S('INTEGER', 'traveller age') }, required: ['choice', 'km'] } },
  ],
}];

const round = (v, d = 1) => (typeof v === 'number' ? Number(v.toFixed(d)) : v);
const slim = (w) => w && ({ startHour: w.startHour, endHour: w.endHour, durationH: w.durationH, place: w.place, activity: w.activity, meanPm25: round(w.meanPm25, 0), anyTrapped: w.anyTrapped, doseUg: round(w.doseUg, 0), cigarettes: round(w.cigarettes, 1) });

export function makeToolRunner({ snapshot, members, plans }) {
  const cur = snapshot.hours[snapshot.nowIndex];
  const find = (id) => { const m = members.find((x) => x.id === id); if (!m) throw new Error(`Unknown member_id ${id}`); return m; };
  return {
    get_ventilation: () => {
      const next = snapshot.hours.slice(snapshot.nowIndex, snapshot.nowIndex + 24);
      return { trappedHoursNext24: next.filter((h) => h.trapped).length, nowTrapped: cur.trapped, nowPm25: round(cur.pm25c, 0), bestWindow: snapshot.best && { startHour: snapshot.best.startHour, endHour: snapshot.best.endHour % 24 } };
    },
    get_smoke: () => { const s = snapshot.smoke; return { label: s.label, count: s.count, atLeast: true, etaHours: s.etaHours == null ? null : round(s.etaHours, 0), nearestKm: s.nearest ? round(s.nearest.distKm, 0) : null }; },
    get_member_plan: ({ member_id }) => { find(member_id); const p = plans[member_id]; return { baseline: slim(p.baseline), recommended: slim(p.recommended), doseSavedUg: round(p.doseSavedUg, 0), cigarettesSaved: round(p.cigarettesSaved, 1), indoorAlt: slim(p.indoorAlt), changed: p.changed }; },
    evaluate_window: ({ member_id, start_hour, duration_hours, place, activity }) => {
      const m = find(member_id);
      const idx = snapshot.hours.findIndex((h, i) => i >= snapshot.nowIndex && hourOfDay(h.time) === Number(start_hour));
      if (idx < 0) throw new Error('start_hour not in next 24 h');
      const w = windowDose(m, snapshot, idx, Math.max(1, Math.min(6, Number(duration_hours))), place, activity);
      if (!w) throw new Error('No data for that window');
      return slim(w);
    },
    get_room_estimate: ({ ach, cadr_m3h = 0, volume_m3 }) => { const r = roomEstimate({ ach, cadr: cadr_m3h, volume: volume_m3, outdoorPm25: cur.pm25c }); return { ioRatio: round(r.io, 2), indoorPm25: round(r.indoorPm25, 0), timeToCleanMinutes: round(r.timeToCleanMinutes, 0) }; },
    get_ledger: ({ choice, km, age = 30 }) => { const l = ledgerFor(choice, Number(km), { conc: cur.pm25c, age }); return { choice: l.label, km: l.km, minutes: round(l.minutes, 0), co2_g: round(l.emit.co2_g, 0), pm25_mg: round(l.emit.pm25_mg, 0), doseUg: round(l.breathe.doseUg, 0), cigarettes: round(l.breathe.cigarettes, 1), factorsVerified: l.verified }; },
  };
}

const RETRYABLE = new Set([404, 429, 500, 502, 503, 504]); // retired, rate-limited or overloaded: try the next model

async function generate(body) {
  let lastErr;
  for (const model of modelCandidates()) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
      });
      if (r.ok) { workingModel = model; return await r.json(); }
      lastErr = new Error(`Gemini HTTP ${r.status} (${model}): ${(await r.text()).slice(0, 200)}`);
      if (!RETRYABLE.has(r.status)) throw lastErr; // e.g. 400/401/403: a bad request or key, cycling models would only hide it
    } catch (e) {
      if (e.name !== 'TimeoutError' && e.name !== 'AbortError' && !String(e.message).startsWith('Gemini HTTP')) throw e;
      lastErr = lastErr && String(lastErr.message).startsWith('Gemini HTTP') && e === lastErr ? lastErr : new Error(`Gemini timed out (${model})`);
      if (String(e.message).startsWith('Gemini HTTP') && !RETRYABLE.has(Number(/HTTP (\d+)/.exec(e.message)[1]))) throw e;
    }
  }
  throw lastErr;
}

const parseJson = (t) => { const m = t.replace(/```json|```/g, '').match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; };

/** Gemini function-calling loop. Returns { parsed, toolResults }. */
export async function runGemini({ snapshot, members, plans, lang }) {
  const run = makeToolRunner({ snapshot, members, plans });
  const toolResults = [];
  const contents = [{ role: 'user', parts: [{ text: `Family: ${JSON.stringify(members.map((m) => ({ member_id: m.id, name: m.name, age: m.age, usual_outdoor_activity: m.activity })))}.\nCall tools for each member (get_member_plan at minimum), plus get_ventilation and get_smoke, then give the JSON plan.` }] }];
  for (let step = 0; step < 10; step++) {
    const res = await generate({ systemInstruction: { parts: [{ text: SYSTEM_RULES(lang) }] }, contents, tools: TOOLS, generationConfig: { temperature: 0.3 } });
    const content = res.candidates?.[0]?.content;
    if (!content) throw new Error('Gemini returned no content');
    contents.push(content);
    const calls = (content.parts || []).filter((p) => p.functionCall);
    if (!calls.length) {
      const text = (content.parts || []).map((p) => p.text || '').join('');
      const parsed = parseJson(text);
      if (parsed?.cards) return { parsed, toolResults };
      contents.push({ role: 'user', parts: [{ text: 'Return ONLY the JSON object described in the rules.' }] });
      continue;
    }
    const parts = calls.map(({ functionCall: { name, args } }) => {
      let response;
      try { response = { result: run[name](args || {}) }; } catch (e) { response = { error: String(e.message) }; }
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
  const allowed = allowedFromTools([toolResults, plans, members.map((m) => ({ age: m.age, d: m.durationH, s: m.startHour }))]);
  let removed = 0;
  const cards = members.map((m) => {
    const c = parsed?.cards?.find((x) => x.member_id === m.id) || {};
    const tips = (c.tips || []).filter((t) => {
      const bad = unverifiedNumbers(`${t.text} ${t.physics}`, allowed);
      if (bad.length) removed++;
      return t.text && t.physics && !bad.length;
    }).slice(0, 3);
    const headlineBad = c.headline ? unverifiedNumbers(c.headline, allowed).length > 0 : true;
    const p = plans[m.id];
    const fallback = !tips.length;
    return {
      member_id: m.id, name: m.name, age: m.age,
      headline: headlineBad ? null : c.headline,
      risk: RISK.has(c.risk) ? c.risk : (p.baseline?.meanPm25 > 120 ? 'high' : p.baseline?.meanPm25 > 60 ? 'moderate' : 'low'),
      tips: fallback ? ruleTips(p, snapshot) : tips,
      tipsSource: fallback ? 'rules' : source,
      numbers: {
        baseline: p.baseline && { startHour: p.baseline.startHour, endHour: p.baseline.endHour, doseUg: p.baseline.doseUg, cigarettes: p.baseline.cigarettes, meanPm25: p.baseline.meanPm25 },
        recommended: p.recommended && { startHour: p.recommended.startHour, endHour: p.recommended.endHour, doseUg: p.recommended.doseUg, cigarettes: p.recommended.cigarettes, meanPm25: p.recommended.meanPm25 },
        doseSavedUg: p.doseSavedUg, cigarettesSaved: p.cigarettesSaved, changed: p.changed,
        indoorSavedUg: p.indoorSaved?.doseSavedUg ?? null, indoorCigarettesSaved: p.indoorSaved?.cigarettesSaved ?? null,
      },
    };
  });
  return { summary: parsed?.summary && unverifiedNumbers(parsed.summary, allowed).length === 0 ? parsed.summary : null, cards, guard: { removedTips: removed }, source };
}

export async function makePlan({ snapshot, members, lang }) {
  const plans = Object.fromEntries(members.map((m) => [m.id, planMember(m, snapshot)]));
  if (!process.env.GEMINI_API_KEY) return { ...assemble({ parsed: null, toolResults: [], members, plans, snapshot, source: 'rules' }), note: 'GEMINI_API_KEY not set – showing rule-based English tips.' };
  try {
    const { parsed, toolResults } = await runGemini({ snapshot, members, plans, lang });
    return assemble({ parsed, toolResults, members, plans, snapshot, source: 'gemini' });
  } catch (e) {
    console.error('Gemini failed:', e.message);
    return { ...assemble({ parsed: null, toolResults: [], members, plans, snapshot, source: 'rules' }), note: 'AI unavailable right now – showing rule-based English tips.' };
  }
}

export async function describeSky({ imageBase64, mime = "image/jpeg", lang, hazeLabel }) {
  if (!process.env.GEMINI_API_KEY) return { text: null, note: 'GEMINI_API_KEY not set' };
  const res = await generate({
    systemInstruction: { parts: [{ text: `You describe a sky/skyline photo for a family air-quality app. Reply in ${LANG_NAME[lang] || 'English'} in 2 short sentences: visibility, sky colour, visible haze or smoke layers. Do not state any numbers except the haze label provided ("${hazeLabel}"). No medical advice. Do not claim an exact air quality value.` }] },
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mime, data: imageBase64 } }, { text: `On-device haze score label: ${hazeLabel}. Describe what you see.` }] }],
    generationConfig: { temperature: 0.2, maxOutputTokens: 200 },
  });
  const text = (res.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  return { text: unverifiedNumbers(text, new Set()).length ? text.replace(/\d+(?:[.,]\d+)?/g, '').replace(/\s{2,}/g, ' ') : text };
}
