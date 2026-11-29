// Tiny client-side word helpers for answers to pending questions (no network round-trip).
export function norm(s = '') {
  return String(s).normalize('NFC').toLowerCase().replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d)).replace(/़/g, '').replace(/ँ/g, 'ं')
    .replace(/[“”"'`’‘!?।,.\-_/():;]/g, ' ').replace(/\s+/g, ' ').trim();
}

const YES = ['haan', 'han', 'haa', 'ha', 'hanji', 'haanji', 'yes', 'ok', 'okay', 'theek hai', 'thik hai', 'sahi hai', 'bhej do', 'likh do', 'kar do', 'jod do', 'हां', 'हा', 'हांजी', 'ठीक है', 'सही है', 'भेज दो', 'लिख दो', 'कर दो', 'जोड़ दो'];
const NO = ['nahi', 'nahin', 'nai', 'na', 'no', 'mat', 'rehne do', 'rahne do', 'cancel', 'नहीं', 'नही', 'ना', 'मत', 'रहने दो', 'कैंसल'];
const has = (s, list) => list.some((w) => (' ' + s + ' ').includes(' ' + w + ' '));

export const isYes = (t) => { const s = norm(t); return s.split(' ').length <= 4 && has(s, YES) && !has(s, NO); };
export const isNo = (t) => { const s = norm(t); return s.split(' ').length <= 4 && has(s, NO); };

const NUM = { ek: 1, 'एक': 1, do: 2, 'दो': 2, teen: 3, 'तीन': 3, char: 4, chaar: 4, 'चार': 4, paanch: 5, panch: 5, 'पांच': 5, chhe: 6, 'छह': 6, saat: 7, 'सात': 7, aath: 8, 'आठ': 8, nau: 9, 'नौ': 9, das: 10, 'दस': 10, bees: 20, 'बीस': 20, tees: 30, 'तीस': 30, pachas: 50, pachaas: 50, 'पचास': 50 };
const DIGITS = { zero: 0, shunya: 0, 'शून्य': 0, 'जीरो': 0, ek: 1, 'एक': 1, do: 2, 'दो': 2, teen: 3, 'तीन': 3, char: 4, chaar: 4, 'चार': 4, paanch: 5, panch: 5, 'पांच': 5, chhe: 6, 'छह': 6, saat: 7, 'सात': 7, aath: 8, 'आठ': 8, nau: 9, 'नौ': 9 };
// "20", "20 rupaye", "bees", "do sau" → number
export function parseSpokenNumber(t) {
  const s = norm(t);
  const d = s.match(/\d+(\.\d+)?/);
  if (d) return Number(d[0]);
  const toks = s.split(' ');
  for (let i = 0; i < toks.length; i++) {
    const v = NUM[toks[i]];
    if (v) return /^(sau|सौ)$/.test(toks[i + 1] || '') ? v * 100 : v;
  }
  return null;
}

// Spoken phone digits: "nau aath saat chhe paanch char teen do ek zero" → "9876543210".
// Accepts mixed digits and words, so "98765 43210" and Devanagari both work.
export function parseSpokenDigits(t) {
  const out = [];
  for (const tok of norm(t).split(' ')) {
    if (/^\d$/.test(tok)) out.push(tok);
    else if (Object.prototype.hasOwnProperty.call(DIGITS, tok)) out.push(String(DIGITS[tok]));
  }
  return out.join('');
}

// Pick an option from a spoken answer: "Monaco", "Ramesh wale", "pehla", "doosra"
export function matchOption(text, options, namesOf) {
  const s = norm(text);
  const ordinals = [['pehla', 'pehle', 'first', 'पहला', 'पहले', '1'], ['doosra', 'dusra', 'doosre', 'second', 'दूसरा', 'दूसरे', '2'], ['teesra', 'third', 'तीसरा', '3']];
  for (let i = 0; i < Math.min(options.length, 3); i++) if (has(s, ordinals[i])) return options[i];
  const tokenSets = options.map((o) => new Set(namesOf(o).flatMap((n) => norm(n).split(' ')).filter((t) => t.length > 1)));
  const scores = options.map((o, i) => {
    const unique = [...tokenSets[i]].filter((t) => tokenSets.every((set, j) => j === i || !set.has(t)));
    return unique.filter((t) => has(s, [t])).length;
  });
  const best = Math.max(...scores);
  if (best > 0 && scores.filter((x) => x === best).length === 1) return options[scores.indexOf(best)];
  return null;
}

export const titleCase = (s = '') => s.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
