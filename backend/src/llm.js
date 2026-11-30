// LLM interpreter: transcript → raw JSON actions.
// Provider chain: primary (LLM_PROVIDER + LLM_API_KEY) → OpenRouter (OPENROUTER_API_KEY) → Gemini → Mistral → offline rule parser.
// The LLM NEVER does arithmetic: it only extracts intent, names, quantities and units.

import { z } from 'zod';

const PRIMARY = (process.env.LLM_PROVIDER || 'anthropic').toLowerCase();
const PRIMARY_KEY = process.env.LLM_API_KEY || '';
const DEFAULT_MODELS = {
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-4.1-mini',
  gemini: 'gemini-2.5-flash',
  groq: 'openai/gpt-oss-120b', // Groq OpenAI-compatible API; gpt-oss-120b supports JSON mode
};
const PRIMARY_MODEL = process.env.LLM_MODEL || DEFAULT_MODELS[PRIMARY];

const MISTRAL_KEY = process.env.MISTRAL_API_KEY || '';
const MISTRAL_MODEL = process.env.MISTRAL_MODEL || 'mistral-small-latest';
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || DEFAULT_MODELS.gemini;
// OpenRouter is OpenAI-compatible and gives access to many models behind one key. gpt-oss-20b is
// the default fallback; set OPENROUTER_MODEL to any model id the key can use.
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'openai/gpt-oss-20b';
const TIMEOUT_MS = 8000; // per provider; a slow provider must not keep the shopkeeper waiting

// Circuit breaker: a key that is rejected (401/402/403) will not start working on the next
// sentence, so stop paying a round trip for it. 429/5xx/timeouts keep the normal fallback.
const BREAKER_MS = Number(process.env.LLM_BREAKER_MS || 10 * 60 * 1000);
const BREAK_CODES = new Map([
  [401, { log: 'unauthorized', short: 'auth' }],
  [402, { log: 'no billing', short: 'billing' }],
  [403, { log: 'forbidden', short: 'forbidden' }],
]);
const down = new Map(); // provider name -> { until, status }

function disabledFor(name) {
  const d = down.get(name);
  if (!d) return null;
  if (Date.now() >= d.until) {
    down.delete(name); // cooldown over: give the provider another chance
    return null;
  }
  return d;
}

function trip(name, status) {
  down.set(name, { until: Date.now() + BREAKER_MS, status });
  const span = BREAKER_MS >= 60000 ? `${Math.round(BREAKER_MS / 60000)}m` : `${BREAKER_MS}ms`;
  console.log(`[llm] ${name} disabled ${span} (${status} ${BREAK_CODES.get(status).log})`);
}

// Test helper: forget every disabled provider.
export function resetLLMBreaker() {
  down.clear();
}

// Providers actually usable, in the order they are tried: primary → OpenRouter → Gemini → Mistral.
function providers() {
  const list = [];
  if (PRIMARY_KEY) list.push({ name: PRIMARY, model: PRIMARY_MODEL, key: PRIMARY_KEY });
  if (OPENROUTER_KEY) list.push({ name: 'openrouter', model: OPENROUTER_MODEL, key: OPENROUTER_KEY });
  if (GEMINI_KEY) list.push({ name: 'gemini', model: GEMINI_MODEL, key: GEMINI_KEY });
  if (MISTRAL_KEY) list.push({ name: 'mistral', model: MISTRAL_MODEL, key: MISTRAL_KEY });
  return list;
}

export const llmEnabled = () => providers().length > 0;
// Provider NAMES and breaker state only — never keys.
export const llmInfo = () => {
  const p = providers();
  if (!p.length) return 'rules';
  const parts = p.map((x) => {
    const off = disabledFor(x.name);
    return off ? `${x.name} (unavailable: ${BREAK_CODES.get(off.status).short})` : `${x.name}:${x.model}`;
  });
  return `${parts.join(' → ')} → rules`;
};

const num = z.preprocess((v) => (v === null || v === undefined || v === '' ? 0 : Number(v)), z.number().catch(0));
const str = z.preprocess((v) => (v === null || v === undefined ? '' : String(v)), z.string());
const ActionSchema = z.object({
  type: z.enum(['add_item', 'edit_item', 'remove_item', 'set_payment', 'receive_payment', 'add_stock', 'query', 'reorder', 'remind', 'undo', 'confirm', 'cancel', 'clarify']).catch('clarify'),
  product: str.optional().default(''),
  quantity: num.optional().default(0),
  unit: str.optional().default(''),
  customer: str.optional().default(''),
  payment: str.optional().default(''),
  amount: num.optional().default(0),
  expiry: str.optional().default(''),
  query: str.optional().default(''),
  confidence: num.optional().default(0.8),
});
const ResultSchema = z.object({
  actions: z.array(ActionSchema).default([]),
  reply_text: str.optional().default(''),
  reply_language: str.optional().default(''),
});

function systemPrompt(snapshot, draft) {
  const byId = new Map(snapshot.products.map((p) => [p.id, p]));
  // Compact catalog: "Name/हिंदी|aliases|unit" keeps the prompt small enough for Groq's free 8k TPM limit.
  const unitCode = (p) => (p.unit === 'kg' ? `kg${Number(p.pack_size)}` : p.unit === 'l' ? `l${Number(p.pack_size)}` : 'pc');
  const catalog = snapshot.products.map((p) => `${p.name_en}/${p.name_hi || ''}|${(p.aliases || []).join(',')}|${unitCode(p)}`).join('\n');
  const customers = snapshot.customers.map((c) => c.name).join(', ');
  const bill = draft.map((l) => ({ product: byId.get(l.productId)?.name_en, quantity: l.qty }));
  const today = new Date().toISOString().slice(0, 10);
  return `You are the language engine of "Kaho Kirana", a voice billing assistant for Indian kirana shops.
The shopkeeper speaks Hindi, English, Hinglish, Marathi, Gujarati, Tamil, etc. Transcripts may be in Latin or native script, may be noisy, and may contain self-corrections.
Convert the utterance into actions. Return ONLY a JSON object, no prose:
{"actions":[{"type":"","product":"","quantity":0,"unit":"","customer":"","payment":"","amount":0,"expiry":"","query":"","confidence":0.0}],"reply_text":"","reply_language":""}

Action types:
- add_item: product (catalog name if it matches, else the spoken name), quantity (number), unit (kilo|gram|pav|litre|ml|packet|peti|darjan or "" if not said). Several items → several add_item actions.
- edit_item: change quantity of a line already in the bill ("Parle-G teen kar do"). If the user corrects the item just added ("nahi, do packet"), use product "".
- remove_item: product to remove ("doodh hata do").
- set_payment: payment = cash | upi | credit. For credit include customer ("Sharma ji ke khate mein likh do" → credit, customer "Sharma ji").
- receive_payment: a customer pays part/all of their udhaar ("Sharma ji ne 200 diye", "Sharma ji ne do sau jama kiye"). customer, amount = rupees paid.
- add_stock: goods received from distributor. product, quantity, unit, amount = total purchase cost in rupees, expiry = "YYYY-MM", "YYYY-MM-DD" or the month name if said.
- query: query = sales_today | low_stock | balance | expiring | top_items; customer for balance.
- reorder: the user asks to order stock; product.
- remind: send dues reminders; amount = minimum dues threshold (default 500).
- undo: "galat ho gaya", "pichla cancel".
- confirm / cancel: ONLY when the whole utterance is yes ("haan", "theek hai", "haan bhej do") or no ("nahi", "rehne do").
- clarify: you cannot understand; put one short question in reply_text in the user's language.

Number words: ek=1, do=2, teen=3, char=4, paanch=5, chhe=6, saat=7, aath=8, nau=9, das=10, aadha=0.5, dedh=1.5, dhai=2.5, sava=1.25, pav=0.25 kg. Units: peti=box of 48, darjan=12.
Rules:
- NEVER calculate prices, totals, balances or stock. Just extract.
- "do" can be the number 2 or the verb ("kar do", "likh do", "de do"); decide from context.
- For "aadha litre", "dedh kilo" and similar fractions, keep the fraction in quantity and set unit (litre/kilo); never round 0.5 up to 1.
- If a product sounds like more than one catalog item (e.g. "pearl" → Parle-G or Parle Monaco), return the spoken word as product, not a guess; the app will ask which one.
- If a customer name matches more than one account (e.g. "Gupta ji" → Ramesh or Suresh), return the spoken name exactly; do not pick one.
- For credit, always return set_payment with the customer name even if the customer is not in the Customers list; the app will offer to add them.
- Self-correction: "teen... nahi, do packet" → quantity 2.
- Quantity not said → quantity 0 (the app defaults to 1 and highlights it).
- Never invent items or customers that were not spoken.
- confidence 0..1 for each action. If below 0.7, return a clarify action instead.
- reply_language: main language of the utterance as an ISO code (hi, en, mr, gu, ta, ...).

Catalog (name/hindi|aliases|unit; kgN = N kg pack, lN = N litre pack, pc = packet/piece):
${catalog}
Customers: ${customers}
Current bill: ${JSON.stringify(bill)}
Today: ${today}

Examples:
"Do kilo atta, ek Parle-G aur aadha litre Amul doodh" → {"actions":[{"type":"add_item","product":"Aashirvaad Atta 1kg","quantity":2,"unit":"kilo","confidence":0.95},{"type":"add_item","product":"Parle-G","quantity":1,"unit":"","confidence":0.95},{"type":"add_item","product":"Amul Doodh 500ml","quantity":0.5,"unit":"litre","confidence":0.9}],"reply_text":"","reply_language":"hi"}
"Parle-G teen kar do" → {"actions":[{"type":"edit_item","product":"Parle-G","quantity":3,"confidence":0.95}],"reply_text":"","reply_language":"hi"}
"Sharma ji ke khate mein likh do" → {"actions":[{"type":"set_payment","payment":"credit","customer":"Sharma ji","confidence":0.95}],"reply_text":"","reply_language":"hi"}
"Sharma ji ne 200 diye" → {"actions":[{"type":"receive_payment","customer":"Sharma ji","amount":200,"confidence":0.95}],"reply_text":"","reply_language":"hi"}
"Distributor se 2 peti Maggi aayi, 1300 rupaye, expiry March" → {"actions":[{"type":"add_stock","product":"Maggi","quantity":2,"unit":"peti","amount":1300,"expiry":"March","confidence":0.9}],"reply_text":"","reply_language":"hi"}
"Jinka 500 se zyada baaki hai unko yaad dilao" → {"actions":[{"type":"remind","amount":500,"confidence":0.9}],"reply_text":"","reply_language":"hi"}`;
}

// Classify a failure for the log line (never includes the key or the transcript).
function reason(e) {
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return 'timeout';
  if (e?.status) return `HTTP ${e.status}`;
  if (e?.invalid) return 'invalid JSON';
  return 'network';
}

async function postJson(url, init, provider) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    throw Object.assign(new Error(`${provider} ${r.status}`), { status: r.status, detail: body.slice(0, 200) });
  }
  return r.json();
}

async function callProvider(system, user, { name, model, key }) {
  if (name === 'openai' || name === 'groq') {
    // Groq is OpenAI-compatible; same request shape, different base URL and model.
    const url = name === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const data = await postJson(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    }, name);
    return data.choices?.[0]?.message?.content || '';
  }
  if (name === 'openrouter') {
    // OpenRouter: one OpenAI-compatible endpoint for many models. The referer/title are optional
    // attribution headers OpenRouter uses for its dashboard.
    const data = await postJson('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
        'HTTP-Referer': 'https://kaho-kirana.onrender.com',
        'X-Title': 'Kaho Kirana',
      },
      body: JSON.stringify({ model, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    }, 'openrouter');
    return data.choices?.[0]?.message?.content || '';
  }
  if (name === 'mistral') {
    const data = await postJson('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    }, 'mistral');
    return data.choices?.[0]?.message?.content || '';
  }
  if (name === 'gemini') {
    const data = await postJson(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
    }, 'gemini');
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }
  const data = await postJson('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 700, temperature: 0, system, messages: [{ role: 'user', content: user }] }),
  }, 'anthropic');
  return data.content?.map((c) => c.text || '').join('') || '';
}

// Same zod schema for every provider: a malformed answer is an error, so the next provider gets a turn.
function parseResult(text) {
  const jsonStr = String(text).slice(String(text).indexOf('{'), String(text).lastIndexOf('}') + 1);
  if (!jsonStr.startsWith('{')) throw Object.assign(new Error('No JSON object in reply'), { invalid: true });
  try {
    return ResultSchema.parse(JSON.parse(jsonStr));
  } catch (e) {
    throw Object.assign(new Error(`Invalid action JSON: ${e.message}`), { invalid: true });
  }
}

// Try each provider in order; the caller (service.js) falls back to the rule parser if all fail.
export async function interpretWithLLM(transcript, snapshot, draft) {
  const system = systemPrompt(snapshot, draft);
  const chain = providers();
  const failures = [];
  for (const p of chain) {
    // A provider that just rejected its key is skipped without a request until the cooldown ends.
    if (disabledFor(p.name)) continue;
    try {
      const parsed = parseResult(await callProvider(system, transcript, p));
      console.log(`[llm] ${failures.length ? `${failures.join(' → ')} → ` : ''}${p.name} ok`);
      return { ...parsed, source: `llm:${p.name}` };
    } catch (e) {
      failures.push(`${p.name} failed (${reason(e)})`);
      if (e.detail) console.warn(`[llm] ${p.name} error body: ${e.detail}`);
      if (BREAK_CODES.has(e.status)) trip(p.name, e.status);
    }
  }
  if (failures.length) console.warn(`[llm] ${failures.join(' → ')} → rules`);
  throw Object.assign(new Error('All LLM providers failed'), { source: 'rules' });
}
