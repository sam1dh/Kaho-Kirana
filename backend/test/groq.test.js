import test from 'node:test';
import assert from 'node:assert/strict';

// Groq is OpenAI-compatible. This test checks the request shape without using a real key.
test('Groq provider calls the OpenAI-compatible endpoint and parses JSON actions', async () => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'gsk_test';
  process.env.LLM_MODEL = 'openai/gpt-oss-120b';

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, opts });
    return new Response(JSON.stringify({
      choices: [{ message: { content: '{"actions":[{"type":"add_item","product":"Parle-G","quantity":1,"confidence":0.95}],"reply_text":"","reply_language":"hi"}' } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    // Query string busts the ESM cache so the provider env vars above are used.
    const { interpretWithLLM, llmInfo } = await import('../src/llm.js?groq-test');
    assert.equal(llmInfo(), 'groq:openai/gpt-oss-120b → rules');

    const snapshot = {
      products: [{ id: 'p1', name_en: 'Parle-G', name_hi: 'पारले-जी', aliases: ['parle'], unit: 'pc', pack_size: 1 }],
      customers: [],
    };
    const res = await interpretWithLLM('ek Parle-G', snapshot, []);
    assert.equal(res.actions[0].type, 'add_item');
    assert.equal(res.actions[0].product, 'Parle-G');

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(calls[0].opts.headers.Authorization, 'Bearer gsk_test');
    const body = JSON.parse(calls[0].opts.body);
    assert.equal(body.model, 'openai/gpt-oss-120b');
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.match(body.messages[0].content, /receive_payment/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
