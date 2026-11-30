// Text helpers shared by the rule parser and the resolver.
// Handles Latin Hinglish and Devanagari (Chrome hi-IN speech recognition returns Devanagari).

const DEVANAGARI_DIGITS = '०१२३४५६७८९';

export function normalize(input = '') {
  let s = String(input).normalize('NFC').toLowerCase();
  s = s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
  s = s.replace(/(\d),(\d)/g, '$1$2'); // 1,300 → 1300
  s = s.replace(/़/g, ''); // nukta: ख़ → ख
  s = s.replace(/ँ/g, 'ं'); // chandrabindu → anusvara: हाँ → हां
  s = s.replace(/₹/g, ' rupaye ');
  s = s.replace(/(\d)\s*(kg|ml|g|l)\b/g, '$1 $2'); // 500ml → 500 ml
  s = s.replace(/[“”"'`’‘!?।॥:;()\[\]{}]/g, ' ');
  s = s.replace(/[-_/.,]/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

export const tokens = (s) => normalize(s).split(' ').filter(Boolean);

// Number words → value. Fractions are quantities (aadha = 0.5).
export const NUMBER_WORDS = {
  ek: 1, ik: 1, one: 1, 'एक': 1,
  do: 2, two: 2, 'दो': 2,
  teen: 3, tin: 3, three: 3, 'तीन': 3,
  char: 4, chaar: 4, four: 4, 'चार': 4,
  paanch: 5, panch: 5, paach: 5, five: 5, 'पांच': 5, 'पाच': 5,
  chhe: 6, chah: 6, che: 6, chhah: 6, six: 6, 'छह': 6, 'छः': 6, 'छे': 6,
  saat: 7, sat: 7, seven: 7, 'सात': 7,
  aath: 8, ath: 8, eight: 8, 'आठ': 8,
  nau: 9, nine: 9, 'नौ': 9,
  das: 10, dus: 10, ten: 10, 'दस': 10,
  gyarah: 11, 'ग्यारह': 11, barah: 12, 'बारह': 12, pandrah: 15, 'पंद्रह': 15,
  bees: 20, 'बीस': 20, pachees: 25, 'पच्चीस': 25, tees: 30, 'तीस': 30, chalees: 40, 'चालीस': 40, pachaas: 50, pachas: 50, 'पचास': 50,
  aadha: 0.5, adha: 0.5, aadhi: 0.5, adhi: 0.5, half: 0.5, 'आधा': 0.5, 'आधी': 0.5,
  dedh: 1.5, derh: 1.5, 'डेढ': 1.5, 'डेढ़': 1.5,
  dhai: 2.5, dhaai: 2.5, 'ढाई': 2.5,
  sava: 1.25, 'सवा': 1.25,
};
const MULTIPLIERS = { sau: 100, 'सौ': 100, hundred: 100, hazaar: 1000, hazar: 1000, 'हजार': 1000, thousand: 1000 };

export function numberValue(tok) {
  if (/^\d+(\.\d+)?$/.test(tok)) return Number(tok);
  return NUMBER_WORDS[tok] ?? null;
}

// Units → canonical unit + factor in base units (kg, l, pc).
export const UNIT_WORDS = {
  kilo: ['kg', 1], kg: ['kg', 1], kgs: ['kg', 1], kilogram: ['kg', 1], 'किलो': ['kg', 1],
  gram: ['kg', 0.001], grams: ['kg', 0.001], g: ['kg', 0.001], gm: ['kg', 0.001], 'ग्राम': ['kg', 0.001],
  pav: ['kg', 0.25], pao: ['kg', 0.25], 'पाव': ['kg', 0.25],
  litre: ['l', 1], liter: ['l', 1], ltr: ['l', 1], l: ['l', 1], 'लीटर': ['l', 1], 'लिटर': ['l', 1],
  ml: ['l', 0.001], 'मिली': ['l', 0.001],
  packet: ['pc', 1], packets: ['pc', 1], pkt: ['pc', 1], paket: ['pc', 1], piece: ['pc', 1], pieces: ['pc', 1], pc: ['pc', 1], 'पैकेट': ['pc', 1], 'पीस': ['pc', 1], botal: ['pc', 1], bottle: ['pc', 1], 'बोतल': ['pc', 1],
  peti: ['peti', 48], box: ['peti', 48], carton: ['peti', 48], 'पेटी': ['peti', 48], 'डिब्बा': ['peti', 48],
  darjan: ['darjan', 12], dozen: ['darjan', 12], 'दर्जन': ['darjan', 12],
};

// Read a quantity starting at tokens[i]: "do", "2", "do sau", "dedh", "pav" (as quantity+unit)
export function readNumber(toks, i) {
  const v = numberValue(toks[i]);
  if (v === null) return null;
  let value = v;
  let used = 1;
  const mul = MULTIPLIERS[toks[i + 1]];
  if (mul) { value *= mul; used = 2; }
  return { value, used };
}

// Convert spoken quantity+unit into number of product packs (product.unit/pack_size).
export function toPacks(product, qty, unitWord) {
  const q = Number(qty) > 0 ? Number(qty) : 1;
  const u = unitWord ? UNIT_WORDS[normalize(unitWord)] : null;
  if (!u) {
    // A fractional quantity with no unit means base units for loose kg/l products:
    // "aadha doodh" = 0.5 litre = one 500 ml pack. For 1 kg packs it stays 0.5 kg.
    if (q < 1 && (product.unit === 'kg' || product.unit === 'l')) {
      return round3(q / Number(product.pack_size || 1));
    }
    return round3(q);
  }
  const [canon, factor] = u;
  if (canon === 'peti' || canon === 'darjan') return round3(q * factor);
  if (canon === 'pc') return round3(q);
  if (canon === product.unit) return round3((q * factor) / Number(product.pack_size || 1));
  // Unit mismatch on a pack product: "100 g haldi" = one 100 g pack; "do kilo surf" = 2 packs
  return factor < 1 ? 1 : round3(q);
}

export const round3 = (x) => Math.round(Number(x) * 1000) / 1000;
export const money = (x) => Math.round(Number(x) * 100) / 100;

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

const HONORIFICS = new Set(['ji', 'jee', 'sahab', 'saheb', 'bhai', 'bhaiya', 'didi', 'garu', 'aunty', 'uncle', 'madam', 'sir', 'जी', 'साहब', 'भाई', 'भैया', 'दीदी', 'गारू']);
const FILLERS = new Set(['ka', 'ki', 'ke', 'wala', 'wali', 'wale', 'aur', 'and', 'bhi', 'ek', 'का', 'की', 'के', 'वाला', 'वाली', 'और', 'भी']);

function nameKeys(entity) {
  const raw = [entity.name_en ?? entity.name, entity.name_hi, ...(entity.aliases || [])].filter(Boolean);
  return raw.map((r) => normalize(r));
}

// Score how well a spoken phrase matches an entity (product or customer). 0 = no match.
export function scoreMatch(query, entity, { stripHonorifics = false } = {}) {
  let q = normalize(query);
  let qToks = q.split(' ').filter((t) => t && !FILLERS.has(t) && !(stripHonorifics && HONORIFICS.has(t)));
  q = qToks.join(' ');
  if (!q) return 0;
  let best = 0;
  for (const key of nameKeys(entity)) {
    const kToks = key.split(' ').filter((t) => t && !(stripHonorifics && HONORIFICS.has(t)) && !/^[()]+$/.test(t));
    const k = kToks.join(' ');
    if (!k) continue;
    if (k === q) { best = Math.max(best, 100); continue; }
    if ((' ' + q + ' ').includes(' ' + k + ' ')) { best = Math.max(best, 85 + Math.min(10, k.length / 2)); continue; } // alias inside phrase
    if ((' ' + k + ' ').includes(' ' + q + ' ')) { best = Math.max(best, 80); continue; } // phrase inside name
    const overlap = qToks.filter((t) => kToks.includes(t)).length;
    if (overlap) best = Math.max(best, 55 + (25 * overlap) / Math.max(qToks.length, kToks.length));
    if (q.length >= 4 && k.length >= 4) {
      const d = levenshtein(q, k);
      if (d <= (k.length >= 6 ? 2 : 1)) best = Math.max(best, 70 - d * 5);
    }
    for (const qt of qToks) for (const kt of kToks) {
      if (qt.length >= 4 && kt.length >= 4) {
        const d = levenshtein(qt, kt);
        if (d > 0 && d <= (kt.length >= 5 ? 2 : 1)) best = Math.max(best, 50 - d * 2);
      }
    }
  }
  return best;
}

// Returns { match, candidates, ambiguous }
export function findBest(query, list, opts) {
  const scored = list
    .map((e) => ({ e, s: scoreMatch(query, e, opts) }))
    .filter((x) => x.s >= 45)
    .sort((a, b) => b.s - a.s);
  if (!scored.length) return { match: null, candidates: [], ambiguous: false };
  const top = scored[0];
  const close = scored.filter((x) => top.s - x.s <= 4);
  if (close.length > 1) return { match: null, candidates: close.slice(0, 4).map((x) => x.e), ambiguous: true };
  return { match: top.e, candidates: [top.e], ambiguous: false };
}

const MONTHS = {
  jan: 1, january: 1, 'जनवरी': 1, feb: 2, february: 2, 'फरवरी': 2, mar: 3, march: 3, 'मार्च': 3, apr: 4, april: 4, 'अप्रैल': 4,
  may: 5, mai: 5, 'मई': 5, jun: 6, june: 6, 'जून': 6, jul: 7, july: 7, 'जुलाई': 7, aug: 8, august: 8, 'अगस्त': 8,
  sep: 9, sept: 9, september: 9, 'सितंबर': 9, 'सितम्बर': 9, oct: 10, october: 10, 'अक्टूबर': 10, nov: 11, november: 11, 'नवंबर': 11, 'नवम्बर': 11,
  dec: 12, december: 12, 'दिसंबर': 12, 'दिसम्बर': 12,
};

// "march" | "15 march" | "2027-03" | "2027-03-15" → ISO date (end of month when no day given)
export function parseExpiry(text, now = new Date()) {
  if (!text) return null;
  const s = String(text).trim();
  let m = s.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (m) {
    const [, y, mo, d] = m;
    return d ? `${y}-${mo}-${d}` : endOfMonth(Number(y), Number(mo));
  }
  const toks = normalize(s).split(' ');
  for (let i = 0; i < toks.length; i++) {
    const mo = MONTHS[toks[i]];
    if (!mo) continue;
    const day = Number(toks[i - 1]) || null;
    const curMo = now.getMonth() + 1;
    const year = mo < curMo ? now.getFullYear() + 1 : now.getFullYear();
    if (day && day <= 31) return `${year}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return endOfMonth(year, mo);
  }
  return null;
}

function endOfMonth(y, mo) {
  const d = new Date(Date.UTC(y, mo, 0));
  return d.toISOString().slice(0, 10);
}
