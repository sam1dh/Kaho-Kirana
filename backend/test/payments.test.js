import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from '../src/store/memory.js';
import { makeService } from '../src/service.js';

async function setup() {
  const store = createMemoryStore();
  const svc = makeService(store, { llm: null });
  const shop = await store.createShop({ name: 'Test Kirana' });
  const snap = await store.snapshot(shop.id);
  const cust = (n) => snap.customers.find((c) => c.name === n);
  return { store, svc, shopId: shop.id, cust };
}

test('Customer payment: "Sharma ji ne 200 diye" → ₹250 left, negative ledger, undo restores ₹450', async () => {
  const { store, svc, shopId, cust } = await setup();
  const sharma = cust('Sharma ji');

  const r = await svc.interpret(shopId, { transcript: 'Sharma ji ne 200 diye', draft: [] });
  assert.equal(r.actions[0].type, 'receive_payment');
  assert.equal(r.actions[0].customerId, sharma.id);
  assert.equal(r.actions[0].amount, 200);

  const res = await svc.receivePayment(shopId, { customerId: sharma.id, amount: r.actions[0].amount });
  assert.equal(res.customer.balance, 250);
  assert.equal(res.snapshot.customers.find((c) => c.id === sharma.id).balance, 250);

  const { action } = await svc.lastAction(shopId);
  assert.equal(action.type, 'payment');
  await svc.undo(shopId, action.id);
  assert.equal((await store.snapshot(shopId)).customers.find((c) => c.id === sharma.id).balance, 450);
});

test('Devanagari payment: "शर्मा जी ने दो सौ रुपये दिए" → amount 200', async () => {
  const { svc, shopId, cust } = await setup();
  const r = await svc.interpret(shopId, { transcript: 'शर्मा जी ने दो सौ रुपये दिए', draft: [] });
  assert.equal(r.actions[0].type, 'receive_payment');
  assert.equal(r.actions[0].amount, 200);
  assert.equal(r.actions[0].customerId, cust('Sharma ji').id);
});

test('Ambiguous payer: "Gupta ji ne 100 diye" asks Ramesh or Suresh', async () => {
  const { svc, shopId } = await setup();
  const r = await svc.interpret(shopId, { transcript: 'Gupta ji ne 100 diye', draft: [] });
  assert.equal(r.actions[0].type, 'choose_customer');
  assert.equal(r.actions[0].then.type, 'receive_payment');
  assert.equal(r.actions[0].then.amount, 100);
  assert.equal(r.actions[0].options.length, 2);
});
