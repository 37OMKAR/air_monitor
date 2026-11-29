/** "Never state a number not returned by a tool" – checks free text against tool outputs. */
const DIGIT_SETS = ['०१२३४५६७८९', '੦੧੨੩੪੫੬੭੮੯'];

export function normalizeDigits(s) {
  let out = String(s);
  for (const set of DIGIT_SETS)
    [...set].forEach((d, i) => {
      out = out.split(d).join(String(i));
    });
  return out;
}

// Spelled-out English numbers ("fourteen", "twenty-one", "two hundred") are numbers too. "one" is skipped because it
// is mostly a pronoun ("no one", "one short line").
const UNITS = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};
const TENS = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

export function numberWordsIn(text) {
  const tokens =
    String(text)
      .toLowerCase()
      .match(/[a-z]+/g) || [];
  const found = [];
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    if (w in TENS) {
      const next = tokens[i + 1];
      const unit = next === 'one' ? 1 : next in UNITS && UNITS[next] < 10 ? UNITS[next] : 0;
      found.push(String(TENS[w] + unit));
      if (unit) i++;
    } else if (w in UNITS) {
      found.push(String(tokens[i + 1] === 'hundred' ? UNITS[w] * 100 : UNITS[w]));
      if (tokens[i + 1] === 'hundred') i++;
    } else if (w === 'hundred' || w === 'thousand') found.push(w === 'hundred' ? '100' : '1000');
  }
  return found;
}

function numbersIn(s) {
  return (
    normalizeDigits(s)
      .replace(/PM\s?(2\.5|10|2,5)/gi, 'PM')
      .replace(/NO\s?2/gi, 'NO')
      .match(/\d+(?:[.,]\d+)?/g) || []
  ).map((n) => n.replace(',', '.'));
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
      if (Number.isInteger(v) && v >= 0 && v <= 24) {
        allowed.add(String(v % 12 || 12));
        allowed.add(String(v % 24));
      }
    } else if (typeof v === 'string')
      numbersIn(v).forEach((n) => {
        allowed.add(canon(n));
        if (Number(n) <= 24 && Number.isInteger(Number(n)))
          allowed.add(String(Number(n) % 12 || 12));
      });
    else if (Array.isArray(v)) v.forEach(add);
    else if (v && typeof v === 'object') Object.values(v).forEach(add);
  };
  add(results);
  return allowed;
}

export function unverifiedNumbers(text, allowed) {
  return [...numbersIn(text), ...numberWordsIn(text)].filter((n) => !allowed.has(canon(n)));
}
