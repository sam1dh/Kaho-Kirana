import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from '../src/store/memory.js';
import { resolveActions } from '../src/resolve.js';

async function setup() {
  const store = createMemoryStore();
  const shop = await store.createShop({ name: 'Test Kirana' });
  return store.snapshot(shop.id);
}

test('LLM-expanded ambiguous customer falls back to the spoken base name', async () => {
  const snap = await setup();
  const out = resolveActions(
    [{ type: 'set_payment', payment: 'credit', customer: 'Gupta ji (Ramesh)', confidence: 0.95 }],
    snap,
    [],
    'Gupta ji ke khate mein likh do',
  );
  assert.equal(out[0].type, 'choose_customer');
  assert.equal(out[0].options.length, 2);
});

test('a spoken distinguishing name still matches one customer', async () => {
  const snap = await setup();
  const ramesh = snap.customers.find((c) => c.name === 'Gupta ji (Ramesh)');
  const out = resolveActions(
    [{ type: 'set_payment', payment: 'credit', customer: 'Gupta ji (Ramesh)', confidence: 0.95 }],
    snap,
    [],
    'Ramesh Gupta ji ke khate mein likh do',
  );
  assert.equal(out[0].type, 'set_payment');
  assert.equal(out[0].customerId, ramesh.id);
});
