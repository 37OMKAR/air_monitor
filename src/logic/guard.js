/** "Never state a number not returned by a tool" – checks free text against tool outputs. */
const DIGIT_SETS = ['०१२३४५६७८९', '੦੧੨੩੪੫੬੭੮੯'];

export function normalizeDigits(s) {
  let out = String(s);
  for (const set of DIGIT_SETS) [...set].forEach((d, i) => { out = out.split(d).join(String(i)); });
  return out;
}

function numbersIn(s) {
  return (normalizeDigits(s).replace(/PM\s?(2\.5|10|2,5)/gi, 'PM').replace(/NO\s?2/gi, 'NO').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(',', '.'));
}

function canon(n) {
  const v = Number(n);
  return Number.isFinite(v) ? String(Number(v.toFixed(2))) : n;
}

export function allowedFromTools(results) {
  const allowed = new Set();
  const add = (v) => {
    if (typeof v === 'number' && Number.isFinite(v)) {
      for (const d of [0, 1, 2]) allowed.add(canon(v.toFixed(d)));
      allowed.add(canon(v));
      if (Number.isInteger(v) && v >= 0 && v <= 24) { allowed.add(String(v % 12 || 12)); allowed.add(String(v % 24)); }
    } else if (typeof v === 'string') numbersIn(v).forEach((n) => { allowed.add(canon(n)); if (Number(n) <= 24 && Number.isInteger(Number(n))) allowed.add(String(Number(n) % 12 || 12)); });
    else if (Array.isArray(v)) v.forEach(add);
    else if (v && typeof v === 'object') Object.values(v).forEach(add);
  };
  add(results);
  return allowed;
}

export function unverifiedNumbers(text, allowed) {
  return numbersIn(text).filter((n) => !allowed.has(canon(n)));
}
