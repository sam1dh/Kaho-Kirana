import test from 'node:test';
import assert from 'node:assert/strict';

// These tests exercise the Mistral slot, so keep OpenRouter out of the chain.
delete process.env.OPENROUTER_API_KEY;

// A rejected key (401/402/403) must not be retried on every sentence: the provider is taken
// out of the chain for a cooldown, then retried once. 429/5xx/timeouts keep the normal fallback.
const okReply = (text) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(text) } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
const answer = { actions: [{ type: 'add_item', product: 'Parle-G', quantity: 1, confidence: 0.95 }], reply_text: '', reply_language: 'hi' };

test('402 trips the breaker: Mistral is skipped, then retried after the cooldown', async () => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'gsk_bad';
  process.env.LLM_MODEL = 'openai/gpt-oss-120b';
  process.env.MISTRAL_API_KEY = 'mstrl_test';
  process.env.MISTRAL_MODEL = 'mistral-small-latest';
  process.env.LLM_BREAKER_MS = '1000'; // short cooldown for the test

  const calls = [];
  let mistralBilled = true;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('groq')) return new Response('bad key', { status: 401 });
    return mistralBilled
      ? new Response('{"object":"error","message":"You need a subscription to access this API.","type":"billing_no_api_budget_configured","code":"2314","raw_status_code":402}', { status: 402 })
      : okReply(answer);
  };

  try {
    const { interpretWithLLM, llmInfo } = await import('../src/llm.js?breaker-402');
    const snapshot = { products: [{ id: 'p1', name_en: 'Parle-G', name_hi: 'पारले-जी', aliases: ['parle'], unit: 'pc', pack_size: 1 }], customers: [] };

    // First sentence: both providers are tried and both trip.
    await assert.rejects(() => interpretWithLLM('ek Parle-G', snapshot, []), /All LLM providers failed/);
    assert.deepEqual(calls, ['https://api.groq.com/openai/v1/chat/completions', 'https://api.mistral.ai/v1/chat/completions']);
    assert.equal(llmInfo(), 'groq (unavailable: auth) → mistral (unavailable: billing) → rules');

    // Second sentence inside the cooldown: no request at all.
    await assert.rejects(() => interpretWithLLM('ek Parle-G', snapshot, []), /All LLM providers failed/);
    assert.equal(calls.length, 2, 'disabled providers must not be called again');

    // Cooldown over: Mistral gets one more chance and answers.
    mistralBilled = false;
    await new Promise((r) => setTimeout(r, 1100));
    const res = await interpretWithLLM('ek Parle-G', snapshot, []);
    assert.equal(res.source, 'llm:mistral');
    assert.equal(res.actions[0].product, 'Parle-G');
    assert.equal(calls.length, 4); // groq retried (401 again) → mistral retried (ok)
    assert.match(llmInfo(), /mistral:mistral-small-latest → rules$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('429, 5xx and timeouts do NOT trip the breaker', async () => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'gsk_test';
  process.env.MISTRAL_API_KEY = 'mstrl_test';
  process.env.LLM_BREAKER_MS = '600000';

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return String(url).includes('groq') ? new Response('slow down', { status: 429 }) : okReply(answer);
  };

  try {
    const { interpretWithLLM, llmInfo } = await import('../src/llm.js?breaker-429');
    const snapshot = { products: [{ id: 'p1', name_en: 'Parle-G', name_hi: 'पारले-जी', aliases: ['parle'], unit: 'pc', pack_size: 1 }], customers: [] };
    const res = await interpretWithLLM('ek Parle-G', snapshot, []);
    assert.equal(res.source, 'llm:mistral');
    // Groq stays in the chain: a rate limit is temporary.
    assert.equal(llmInfo(), 'groq:openai/gpt-oss-120b → mistral:mistral-small-latest → rules');
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
