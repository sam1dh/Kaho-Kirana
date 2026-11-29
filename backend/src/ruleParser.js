// Offline rule-based parser for Hinglish / Hindi (Devanagari) kirana commands.
// Used when no LLM key is configured, or when the LLM call fails.
// Produces the SAME raw action shape as the LLM: { type, product, quantity, unit, customer, payment, amount, expiry, query, confidence }

import { normalize, readNumber, UNIT_WORDS } from './text.js';

const has = (s, re) => re.test(s);
const W = (words) => new RegExp(`(^| )(${words.join('|')})( |$)`);

const YES = W(['haan', 'han', 'haa', 'ha', 'hanji', 'haanji', 'yes', 'ok', 'okay', 'theek hai', 'thik hai', 'sahi hai', 'bhej do', 'kar do', 'हां', 'हा', 'हांजी', 'ठीक है', 'सही है', 'भेज दो']);
const NO = W(['nahi', 'nahin', 'nai', 'na', 'no', 'mat', 'rehne do', 'rahne do', 'cancel', 'नहीं', 'नही', 'ना', 'मत', 'रहने दो', 'कैंसल']);
const UNDO = W(['galat ho gaya', 'galti ho gayi', 'pichla cancel', 'pichhla cancel', 'undo', 'wapas lo', 'गलत हो गया', 'गलती हो गई', 'पिछला कैंसल', 'पिछला कैंसिल']);
const Q_SALES = W(['kitni bikri', 'kitna bika', 'aaj ki bikri', 'bikri', 'sales', 'kitni sale', 'कितनी बिक्री', 'बिक्री', 'कितना बिका']);
const Q_TOP = W(['sabse zyada', 'sabse jyada', 'सबसे ज्यादा', 'सबसे ज़्यादा']);
const Q_LOW = W(['khatam', 'khatm', 'kam ho', 'kam hai', 'low stock', 'stock kam', 'खत्म', 'कम हो', 'कम है']);
const Q_EXP = W(['expire', 'expiry', 'expire hone', 'kharab', 'एक्सपायर', 'खराब']);
const Q_BAL = W(['baaki', 'baki', 'bakaya', 'udhaar kitna', 'kitna dena', 'बाकी', 'बकाया']);
const REMIND = W(['yaad dila', 'yaad dilao', 'yaad dilaao', 'remind', 'reminder', 'याद दिला', 'याद दिलाओ']);
const ARRIVAL = W(['aayi', 'aaya', 'aaye', 'aai', 'ayi', 'aya', 'arrived', 'aa gaya', 'aa gayi', 'aagaya', 'आई', 'आया', 'आए', 'आ गया', 'आ गई']);
const PAY_CASH = W(['cash', 'nakad', 'nagad', 'kesh', 'कैश', 'नकद', 'नगद']);
const PAY_UPI = W(['upi', 'phonepe', 'phone pe', 'gpay', 'google pay', 'paytm', 'online', 'qr', 'यूपीआई', 'फोनपे', 'पेटीएम']);
const PAY_CREDIT = W(['khate', 'khata', 'khaate', 'likh do', 'likho', 'udhaar', 'udhar', 'naam likh', 'खाते', 'खाता', 'लिख दो', 'लिखो', 'उधार']);
// Customer paid part/all of their udhaar: "Sharma ji ne 200 diye", "200 jama karo".
const PAY_RECEIVED = W(['jama', 'jamaa', 'jama kiye', 'jama kiya', 'jama karo', 'diye', 'diya', 'de diye', 'de diya', 'chuka diye', 'chuka diya', 'pay kiya', 'payment kiya', 'जमा', 'दिए', 'दिया', 'चुका दिए', 'चुका दिया']);
const REMOVE = W(['hata do', 'hatao', 'hata', 'remove', 'nikal do', 'nikalo', 'mat do', 'हटा दो', 'हटाओ', 'निकाल दो', 'निकालो']);
const EDIT = W(['kar do', 'kardo', 'karo', 'kar dijiye', 'कर दो', 'करो', 'कर दीजिए']);
const REORDER = W(['order bhej', 'order bhejo', 'order bhejna', 'order bhej do', 'order kar', 'order karo', 'order kar do', 'order', 'mangwa', 'mangwao', 'mangao', 'mangwa do', 'reorder', 'ऑर्डर', 'आर्डर', 'मंगवा', 'मंगवाओ', 'मंगाओ']);
const VERB_TAILS = /(^| )(de do|dedo|de dijiye|dijiye|dena|chahiye|chaiye|kar do|likh do|bhej do|hata do|दे दो|दीजिए|देना|चाहिए|कर दो|लिख दो|भेज दो|हटा दो)( |$)/g;
const STOP = new Set(['ka', 'ki', 'ke', 'wala', 'wali', 'wale', 'bhi', 'aur', 'and', 'please', 'bhaiya', 'का', 'की', 'के', 'वाला', 'वाली', 'भी', 'और', 'distributor', 'se', 'से', 'डिस्ट्रीब्यूटर', 'naya', 'bill', 'total', 'rupaye', 'rupay', 'rs', 'rupees', 'रुपये', 'रुपए', 'ab', 'अब']);

const action = (type, fields = {}) => ({ type, product: '', quantity: 0, unit: '', customer: '', payment: '', amount: 0, expiry: '', query: '', confidence: 0.9, ...fields });

// Split "do kilo atta ek parle g aur aadha litre doodh" into item chunks.
export function splitItems(text) {
  const parts = text.split(/,|;| aur | and | और |\n/).map((p) => normalize(p.replace(VERB_TAILS, ' '))).filter(Boolean);
  const items = [];
  for (const part of parts) {
    const toks = part.split(' ');
    let cur = null;
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      const num = readNumber(toks, i);
      // single-letter units ("g", "l") only count right after a number, so "Parle G" stays a name
      const unit = UNIT_WORDS[t] && (t.length > 1 || readNumber(toks, i - 1)) ? UNIT_WORDS[t] : null;
      if (num) {
        if (cur && cur.words.length) { items.push(cur); cur = null; }
        if (!cur) cur = { qty: 0, unit: '', words: [] };
        cur.qty = num.value;
        i += num.used - 1;
        // "pav" right after a number is a unit ("do pav" = 0.5 kg); handled below as unit
        continue;
      }
      if (unit) {
        if (cur && cur.words.length && unit[0] !== 'pc') { items.push(cur); cur = null; }
        if (!cur) cur = { qty: 0, unit: '', words: [] };
        if (!cur.unit) {
          cur.unit = t;
          // "pav kilo" = 250 g: keep 'pav' as the unit and swallow 'kilo'
          if (unit[1] === 0.25 && UNIT_WORDS[toks[i + 1]]?.[0] === 'kg') i++;
          continue;
        }
      }
      if (STOP.has(t)) continue;
      if (!cur) cur = { qty: 0, unit: '', words: [] };
      cur.words.push(t);
    }
    if (cur) items.push(cur);
  }
  // Merge quantity-only chunks into previous item ("amul doodh 500 ml")
  const merged = [];
  for (const it of items) {
    if (!it.words.length && merged.length && !merged[merged.length - 1].qty) {
      Object.assign(merged[merged.length - 1], { qty: it.qty, unit: it.unit || merged[merged.length - 1].unit });
    } else if (it.words.length) merged.push(it);
  }
  return merged;
}

function extractAmount(s) {
  const m = s.match(/(\d+(?:\.\d+)?)\s*(rupaye|rupay|rupees|rs|रुपये|रुपए|रूपए)/);
  return m ? Number(m[1]) : 0;
}

// Money amount from "200", "200 rupaye", "do sau rupaye" — first number in the phrase.
function extractPaymentAmount(s) {
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (m) return Number(m[1]);
  const toks = s.split(' ');
  for (let i = 0; i < toks.length; i++) {
    const n = readNumber(toks, i);
    if (n) return n.value;
  }
  return 0;
}

// Who paid? "Sharma ji ne 200 diye" → "Sharma ji"; "Sharma ji 200 jama karo" → "Sharma ji".
function extractPayer(s) {
  const ne = s.match(/^(.+?)\s+(?:ne|ने)\s+/);
  if (ne) return ne[1].replace(/^(udhaar|udhar|उधार)\s+/, '').trim();
  const bare = s.match(/^(.+?)\s+(?=\d|ek\b|do\b|teen\b|char\b|chaar\b|paanch\b|panch\b|chhe\b|saat\b|aath\b|nau\b|das\b|bees\b|pachaas\b|pachas\b|एक\b|दो\b|तीन\b|चार\b|पांच\b|छह\b|सात\b|आठ\b|नौ\b|दस\b|बीस\b|पचास\b)/);
  return bare ? bare[1].replace(/^(udhaar|udhar|उधार)\s+/, '').trim() : '';
}

function extractCustomerPhrase(s) {
  const m = s.match(/(.+?)\s+(ke khate|ka khata|ke khaate|ke naam|ki khate|के खाते|का खाता|के नाम)/);
  if (m) return m[1].replace(/^(udhaar|udhar|उधार)\s+/, '');
  const m2 = s.match(/(udhaar|udhar|उधार)\s+(.+?)(\s+(likh|लिख).*)?$/);
  if (m2) return m2[2];
  return '';
}

export function parseRules(transcript) {
  const raw = String(transcript || '');
  const s = normalize(raw);
  if (!s) return { actions: [action('clarify', { confidence: 0 })], reply_text: '' };
  const short = s.split(' ').length <= 3;

  // 1) Undo first: "pichla cancel" contains "cancel"/"nahi"-style words but is not a no.
  if (has(s, UNDO)) return { actions: [action('undo')], reply_text: '' };

  // 2) Pure yes / no
  if (short && has(s, YES) && !has(s, NO)) return { actions: [action('confirm')], reply_text: '' };
  if (short && has(s, NO) && !numberIn(s)) return { actions: [action('cancel')], reply_text: '' };

  // 3) Reminders (before balance questions: "jinka 500 se zyada baaki hai, unko yaad dilao")
  if (has(s, REMIND)) {
    const m = s.match(/(\d+)/);
    return { actions: [action('remind', { amount: m ? Number(m[1]) : 500 })], reply_text: '' };
  }

  // 3b) Customer paid part/all of their udhaar: "Sharma ji ne 200 diye", "200 jama karo".
  if (has(s, PAY_RECEIVED) && !has(s, ARRIVAL)) {
    const amount = extractPaymentAmount(s);
    const customer = extractPayer(s);
    return { actions: [action('receive_payment', { customer, amount, confidence: amount > 0 ? 0.9 : 0.4 })], reply_text: '' };
  }

  // 4) Questions
  if (has(s, Q_BAL) && !has(s, PAY_CREDIT)) {
    const cust = s.replace(/(ka|ki|ke|का|की|के)?\s*(kitna|kitni|कितना|कितनी)?\s*(baaki|baki|bakaya|बाकी|बकाया).*$/, '').trim();
    return { actions: [action('query', { query: 'balance', customer: cust })], reply_text: '' };
  }
  if (has(s, Q_EXP) && !has(s, ARRIVAL)) return { actions: [action('query', { query: 'expiring' })], reply_text: '' };
  if (has(s, Q_TOP)) return { actions: [action('query', { query: 'top_items' })], reply_text: '' };
  if (has(s, Q_SALES)) return { actions: [action('query', { query: 'sales_today' })], reply_text: '' };
  if (has(s, Q_LOW) && !has(s, ARRIVAL)) return { actions: [action('query', { query: 'low_stock' })], reply_text: '' };

  // 5) Stock arrival: "Distributor se 2 peti Maggi aayi, 1300 rupaye, expiry March"
  if (has(s, ARRIVAL)) {
    const amount = extractAmount(s);
    let expiry = '';
    const em = s.match(/(expiry|expire|एक्सपायरी|एक्सपायर)\s+(.+)$/);
    if (em) expiry = em[2].split(' ').slice(0, 2).join(' ');
    let rest = s
      .replace(/(\d+(?:\.\d+)?)\s*(rupaye|rupay|rupees|rs|रुपये|रुपए|रूपए)/, ' ')
      .replace(/(expiry|expire|एक्सपायरी|एक्सपायर)\s+.+$/, ' ')
      .replace(ARRIVAL, ' ');
    const [it] = splitItems(rest);
    if (!it) return { actions: [action('clarify', { confidence: 0.4 })], reply_text: 'Kaunsa saaman aaya?' };
    return { actions: [action('add_stock', { product: it.words.join(' '), quantity: it.qty || 1, unit: it.unit, amount, expiry })], reply_text: '' };
  }

  // 6) Reorder request
  if (has(s, REORDER)) {
    const [it] = splitItems(s.replace(REORDER, ' '));
    return { actions: [action('reorder', { product: it ? it.words.join(' ') : '' })], reply_text: '' };
  }

  const actions = [];

  // 7) Payment (may follow items in the same utterance: "... sharma ji ke khate mein likh do")
  let itemText = raw;
  if (has(s, PAY_CREDIT)) {
    actions.push(action('set_payment', { payment: 'credit', customer: extractCustomerPhrase(s) }));
    itemText = '';
  } else if (has(s, PAY_UPI)) {
    actions.push(action('set_payment', { payment: 'upi' }));
    itemText = '';
  } else if (has(s, PAY_CASH)) {
    actions.push(action('set_payment', { payment: 'cash' }));
    itemText = '';
  }
  if (actions.length) return { actions, reply_text: '' };

  // 8) Remove line: "doodh hata do"
  if (has(s, REMOVE)) {
    const prod = s.replace(REMOVE, ' ').split(' ').filter((t) => t && !STOP.has(t)).join(' ');
    return { actions: [action('remove_item', { product: prod })], reply_text: '' };
  }

  // 9) Correction right after an item: "nahi, do packet"
  if (/^(nahi|nahin|nai|no|नहीं|नही)\b/.test(s)) {
    const [it] = splitItems(s.replace(/^(nahi|nahin|nai|no|नहीं|नही)\s*/, ''));
    const num = numberIn(s);
    if (num !== null) {
      return { actions: [action('edit_item', { product: it ? it.words.join(' ') : '', quantity: it?.qty || num, unit: it?.unit || '' })], reply_text: '' };
    }
  }

  // 10) Edit quantity: "Parle-G teen kar do"
  if (has(s, EDIT) && numberIn(s) !== null) {
    const [it] = splitItems(s.replace(EDIT, ' '));
    if (it) return { actions: [action('edit_item', { product: it.words.join(' '), quantity: it.qty, unit: it.unit })], reply_text: '' };
  }

  // 11) Add items. Self-correction inside an item: "teen nahi do packet parle" → keep last number
  const cleaned = itemText.replace(/(\S+)\s*(\.\.\.|…)?\s*(nahi|nahin|नहीं)\s*,?\s*/gi, ' ');
  const items = splitItems(cleaned);
  for (const it of items) {
    actions.push(action('add_item', { product: it.words.join(' '), quantity: it.qty, unit: it.unit, confidence: it.qty ? 0.9 : 0.75 }));
  }
  if (!actions.length) return { actions: [action('clarify', { confidence: 0.3 })], reply_text: '' };
  return { actions, reply_text: '' };
}

function numberIn(s) {
  const toks = s.split(' ');
  for (let i = 0; i < toks.length; i++) {
    const n = readNumber(toks, i);
    if (n) return n.value;
  }
  return null;
}
