import test from 'node:test';
import assert from 'node:assert/strict';

// These tests exercise the Mistral slot, so keep OpenRouter out of the chain.
delete process.env.OPENROUTER_API_KEY;
import { createMemoryStore } from '../src/store/memory.js';
import { makeService } from '../src/service.js';

const okReply = (text) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(text) } }] }), { status: 200, headers: { 'content-type': 'application/json' } });

test('LLM chain: primary fails → Mistral answers, config shows names only', async () => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'gsk_bad';
  process.env.LLM_MODEL = 'openai/gpt-oss-120b';
  process.env.MISTRAL_API_KEY = 'mstrl_test';
  process.env.MISTRAL_MODEL = 'mistral-small-latest';

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    if (String(url).includes('groq')) return new Response('bad key', { status: 401 });
    return okReply({ actions: [{ type: 'add_item', product: 'Parle-G', quantity: 1, confidence: 0.95 }], reply_text: '', reply_language: 'hi' });
  };

  try {
    const { interpretWithLLM, llmInfo } = await import('../src/llm.js?chain-primary-fails');
    assert.equal(llmInfo(), 'groq:openai/gpt-oss-120b → mistral:mistral-small-latest → rules');

    const snapshot = { products: [{ id: 'p1', name_en: 'Parle-G', name_hi: 'पारले-जी', aliases: ['parle'], unit: 'pc', pack_size: 1 }], customers: [] };
    const res = await interpretWithLLM('ek Parle-G', snapshot, []);
    assert.equal(res.source, 'llm:mistral');
    assert.equal(res.actions[0].product, 'Parle-G');

    assert.equal(calls.length, 2);
    assert.equal(calls[1].url, 'https://api.mistral.ai/v1/chat/completions');
    assert.equal(calls[1].opts.headers.Authorization, 'Bearer mstrl_test');
    const body = JSON.parse(calls[1].opts.body);
    assert.equal(body.model, 'mistral-small-latest');
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.match(body.messages[0].content, /receive_payment/); // same system prompt as every provider
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('LLM chain: invalid JSON from Mistral → rule parser answers', async () => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'gsk_bad';
  process.env.MISTRAL_API_KEY = 'mstrl_test';

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => (String(url).includes('groq')
    ? new Response('down', { status: 503 })
    : okReply('not json at all'));

  try {
    const { interpretWithLLM } = await import('../src/llm.js?chain-invalid-json');
    const { parseRules: rules } = await import('../src/ruleParser.js');
    const store = createMemoryStore();
    const svc = makeService(store, { llm: interpretWithLLM });
    const shop = await store.createShop({ name: 'Test Kirana' });
    const res = await svc.interpret(shop.id, { transcript: 'ek Parle-G', draft: [] });
    assert.equal(res.source, 'rules');
    assert.deepEqual(res.actions.map((a) => a.type), rules('ek Parle-G').actions.map((a) => a.type));
    assert.equal(res.actions[0].productId, (await store.snapshot(shop.id)).products.find((p) => p.name_en === 'Parle-G').id);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('LLM chain: every provider failing → rule parser answers, never an error', async () => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'gsk_bad';
  process.env.MISTRAL_API_KEY = 'mstrl_test';

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('network down'); };

  try {
    const { interpretWithLLM, llmEnabled } = await import('../src/llm.js?chain-all-fail');
    assert.ok(llmEnabled());
    const store = createMemoryStore();
    const svc = makeService(store, { llm: interpretWithLLM });
    const shop = await store.createShop({ name: 'Test Kirana' });
    const res = await svc.interpret(shop.id, { transcript: 'do kilo atta', draft: [] });
    assert.equal(res.source, 'rules');
    assert.equal(res.actions[0].type, 'add_item');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('No LLM keys at all: llmInfo is rules and only the parser is used', async () => {
  delete process.env.LLM_API_KEY;
  delete process.env.MISTRAL_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  const { llmEnabled, llmInfo } = await import('../src/llm.js?no-keys');
  assert.equal(llmEnabled(), false);
  assert.equal(llmInfo(), 'rules');
});
