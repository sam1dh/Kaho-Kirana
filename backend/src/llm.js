// LLM interpreter: transcript → raw JSON actions. Provider-agnostic (Anthropic, OpenAI, Gemini) via fetch.
// The LLM NEVER does arithmetic: it only extracts intent, names, quantities and units.

import { z } from 'zod';

const PROVIDER = (process.env.LLM_PROVIDER || 'anthropic').toLowerCase();
const KEY = process.env.LLM_API_KEY || '';
const DEFAULT_MODELS = {
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-4.1-mini',
  gemini: 'gemini-2.5-flash',
  groq: 'openai/gpt-oss-120b', // Groq OpenAI-compatible API; gpt-oss-120b supports JSON mode
};
const MODEL = process.env.LLM_MODEL || DEFAULT_MODELS[PROVIDER];

export const llmEnabled = () => Boolean(KEY);
export const llmInfo = () => (KEY ? `${PROVIDER}:${MODEL}` : 'rules');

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

// One short retry when the provider rate-limits a burst (Groq's free tier is 8k tokens/min).
// If the window is still closed the caller falls back to the rule parser, so the shopkeeper never waits.
async function fetchJson(url, init) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(12000) });
    if (r.ok) return r.json();
    const body = await r.text();
    if (r.status === 429 && attempt === 0) {
      const wait = Math.min(Number(r.headers.get('retry-after')) || 1.5, 3);
      await new Promise((done) => setTimeout(done, wait * 1000));
      continue;
    }
    throw new Error(`${PROVIDER} ${r.status}: ${body}`);
  }
}

async function callProvider(system, user) {
  if (PROVIDER === 'openai' || PROVIDER === 'groq') {
    // Groq is OpenAI-compatible; same request shape, different base URL and model.
    const url = PROVIDER === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const data = await fetchJson(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ model: MODEL, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    });
    return data.choices?.[0]?.message?.content || '';
  }
  if (PROVIDER === 'gemini') {
    const data = await fetchJson(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
    });
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }
  const data = await fetchJson('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 700, temperature: 0, system, messages: [{ role: 'user', content: user }] }),
  });
  return data.content?.map((c) => c.text || '').join('') || '';
}

export async function interpretWithLLM(transcript, snapshot, draft) {
  const text = await callProvider(systemPrompt(snapshot, draft), transcript);
  const jsonStr = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  const parsed = ResultSchema.parse(JSON.parse(jsonStr));
  return parsed;
}
