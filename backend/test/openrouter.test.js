import test from 'node:test';
import assert from 'node:assert/strict';

// OpenRouter is the fallback after the primary LLM: same OpenAI-compatible JSON request,
// so a rejected/rate-limited primary still gets an answer instead of dropping to rules.
const okReply = (text) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(text) } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
const answer = { actions: [{ type: 'add_item', product: 'Parle-G', quantity: 1, confidence: 0.95 }], reply_text: '', reply_language: 'hi' };

test('primary fails → OpenRouter (gpt-oss-20b) answers with the same JSON contract', async () => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'gsk_bad';
  process.env.LLM_MODEL = 'openai/gpt-oss-120b';
  process.env.OPENROUTER_API_KEY = 'sk-or-v1-test';
  process.env.OPENROUTER_MODEL = 'openai/gpt-oss-20b';
  delete process.env.MISTRAL_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    if (String(url).includes('groq')) return new Response('bad key', { status: 401 });
    return okReply(answer);
  };

  try {
    const { interpretWithLLM, llmInfo } = await import('../src/llm.js?openrouter-fallback');
    assert.equal(llmInfo(), 'groq:openai/gpt-oss-120b → openrouter:openai/gpt-oss-20b → rules');

    const snapshot = { products: [{ id: 'p1', name_en: 'Parle-G', name_hi: 'पारले-जी', aliases: ['parle'], unit: 'pc', pack_size: 1 }], customers: [] };
    const res = await interpretWithLLM('ek Parle-G', snapshot, []);
    assert.equal(res.source, 'llm:openrouter');
    assert.equal(res.actions[0].product, 'Parle-G');

    assert.equal(calls.length, 2);
    assert.equal(calls[1].url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(calls[1].opts.headers.Authorization, 'Bearer sk-or-v1-test');
    assert.equal(calls[1].opts.headers['X-Title'], 'Kaho Kirana');
    const body = JSON.parse(calls[1].opts.body);
    assert.equal(body.model, 'openai/gpt-oss-20b');
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.match(body.messages[0].content, /receive_payment/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OpenRouter 402 (key budget exhausted) trips the breaker and rules take over', async () => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'gsk_bad';
  process.env.OPENROUTER_API_KEY = 'sk-or-v1-test';
  process.env.OPENROUTER_MODEL = 'openai/gpt-oss-20b';
  process.env.LLM_BREAKER_MS = '600000';
  delete process.env.MISTRAL_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('groq')) return new Response('bad key', { status: 401 });
    return new Response('{"error":{"message":"Insufficient credits","code":402}}', { status: 402 });
  };

  try {
    const { interpretWithLLM, llmInfo } = await import('../src/llm.js?openrouter-402');
    const snapshot = { products: [{ id: 'p1', name_en: 'Parle-G', name_hi: 'पारले-जी', aliases: ['parle'], unit: 'pc', pack_size: 1 }], customers: [] };

    await assert.rejects(() => interpretWithLLM('ek Parle-G', snapshot, []), /All LLM providers failed/);
    assert.match(llmInfo(), /openrouter \(unavailable: billing\)/);

    // Inside the cooldown no request is made at all.
    await assert.rejects(() => interpretWithLLM('ek Parle-G', snapshot, []), /All LLM providers failed/);
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
