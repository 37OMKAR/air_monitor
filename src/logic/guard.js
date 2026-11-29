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

const singleDigit = (word) => {
  if (word === 'one') return 1;
  return UNITS[word] < 10 ? UNITS[word] : 0;
};

/** The number starting at tokens[i] and how many words it spans, or null if tokens[i] is not a number word. */
function readNumberWord(tokens, i) {
  const word = tokens[i];
  const next = tokens[i + 1];
  if (word in TENS) {
    const unit = singleDigit(next);
    return { value: TENS[word] + unit, span: unit ? 2 : 1 };
  }
  if (word in UNITS) {
    const hundreds = next === 'hundred';
    return { value: hundreds ? UNITS[word] * 100 : UNITS[word], span: hundreds ? 2 : 1 };
  }
  if (word === 'hundred') return { value: 100, span: 1 };
  if (word === 'thousand') return { value: 1000, span: 1 };
  return null;
}

function numberWordsIn(text) {
  const tokens =
    String(text)
      .toLowerCase()
      .match(/[a-z]+/g) || [];
  const found = [];
  for (let i = 0; i < tokens.length;) {
    const read = readNumberWord(tokens, i);
    if (read) found.push(String(read.value));
    i += read ? read.span : 1;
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

function addNumber(allowed, value) {
  for (const decimals of [0, 1, 2]) allowed.add(canon(value.toFixed(decimals)));
  allowed.add(canon(value));
  if (Number.isInteger(value) && value >= 0 && value <= 24) {
    allowed.add(String(value % 12 || 12)); // 15 -> "3" (12-hour clock)
    allowed.add(String(value % 24));
  }
}

function addNumbersFromText(allowed, text) {
  for (const n of numbersIn(text)) {
    allowed.add(canon(n));
    const value = Number(n);
    if (Number.isInteger(value) && value <= 24) allowed.add(String(value % 12 || 12));
  }
}

/** Every number found anywhere in the tool results (numbers, text, arrays, nested objects). */
export function allowedFromTools(results) {
  const allowed = new Set();
  const visit = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) addNumber(allowed, value);
    else if (typeof value === 'string') addNumbersFromText(allowed, value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(results);
  return allowed;
}

export function unverifiedNumbers(text, allowed) {
  return [...numbersIn(text), ...numberWordsIn(text)].filter((n) => !allowed.has(canon(n)));
}
