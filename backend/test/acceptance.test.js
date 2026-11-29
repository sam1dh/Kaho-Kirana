import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from '../src/store/memory.js';
import { makeService } from '../src/service.js';

async function setup() {
  const store = createMemoryStore();
  const svc = makeService(store, { llm: null }); // rule parser only
  const shop = await store.createShop({ name: 'Test Kirana' });
  const snap = await store.snapshot(shop.id);
  const byName = (n) => snap.products.find((p) => p.name_en === n);
  const cust = (n) => snap.customers.find((c) => c.name === n);
  return { store, svc, shopId: shop.id, byName, cust };
}

// Minimal mirror of the frontend draft reducer
function applyToDraft(draft, actions) {
  const d = draft.map((l) => ({ ...l }));
  for (const a of actions) {
    if (a.type === 'add_item') {
      const ex = d.find((l) => l.productId === a.productId);
      if (ex) ex.qty += a.qty; else d.push({ productId: a.productId, qty: a.qty });
    } else if (a.type === 'edit_item') {
      const ex = a.productId ? d.find((l) => l.productId === a.productId) : d[d.length - 1];
      ex.qty = a.qty;
    } else if (a.type === 'remove_item') {
      d.splice(d.findIndex((l) => l.productId === a.productId), 1);
    }
  }
  return d;
}

test('ACCEPTANCE: step-1 bill → "Parle-G teen kar do" → Sharma ji credit = ₹168 bill, ₹618 balance, stock reduced', async () => {
  const { store, svc, shopId, byName, cust } = await setup();
  const atta = byName('Aashirvaad Atta 1kg'), parle = byName('Parle-G'), doodh = byName('Amul Doodh 500ml');

  const r1 = await svc.interpret(shopId, { transcript: 'Do kilo atta, ek Parle-G aur aadha litre Amul doodh.', draft: [] });
  let draft = applyToDraft([], r1.actions);
  assert.deepEqual(draft, [{ productId: atta.id, qty: 2 }, { productId: parle.id, qty: 1 }, { productId: doodh.id, qty: 1 }]);
  const total1 = draft.reduce((s, l) => s + l.qty * [atta, parle, doodh].find((p) => p.id === l.productId).price, 0);
  assert.equal(total1, 148);

  const r2 = await svc.interpret(shopId, { transcript: 'Parle-G teen kar do', draft });
  assert.equal(r2.actions[0].type, 'edit_item');
  draft = applyToDraft(draft, r2.actions);

  const r3 = await svc.interpret(shopId, { transcript: 'Sharma ji ke khate mein likh do', draft });
  assert.deepEqual(r3.actions[0], { type: 'set_payment', method: 'credit', customerId: cust('Sharma ji').id });

  const res = await svc.commitBill(shopId, { lines: draft, payment: 'credit', customerId: r3.actions[0].customerId });
  assert.equal(res.bill.total, 168);
  assert.equal(res.customer.balance, 618);
  const after = await store.snapshot(shopId);
  const stock = (id) => after.products.find((p) => p.id === id).stock;
  assert.equal(stock(atta.id), 38);
  assert.equal(stock(parle.id), 117);
  assert.equal(stock(doodh.id), 14);
});

test('Devanagari transcript (Chrome hi-IN) parses the same bill', async () => {
  const { svc, shopId, byName } = await setup();
  const r = await svc.interpret(shopId, { transcript: 'दो किलो आटा, एक पारले जी और आधा लीटर अमूल दूध', draft: [] });
  const draft = applyToDraft([], r.actions);
  assert.deepEqual(draft.map((l) => l.qty), [2, 1, 1]);
  assert.equal(draft[0].productId, byName('Aashirvaad Atta 1kg').id);
  assert.equal(draft[1].productId, byName('Parle-G').id);
});

test('Items without commas or "aur" are split', async () => {
  const { svc, shopId } = await setup();
  const r = await svc.interpret(shopId, { transcript: 'do kilo cheeni ek dal teen maggi', draft: [] });
  assert.equal(r.actions.filter((a) => a.type === 'add_item').length, 3);
});

test('Correction "nahi, do packet" edits the last line', async () => {
  const { svc, shopId, byName } = await setup();
  const parle = byName('Parle-G');
  const r = await svc.interpret(shopId, { transcript: 'nahi, do packet', draft: [{ productId: parle.id, qty: 3 }] });
  assert.deepEqual(r.actions[0], { type: 'edit_item', productId: parle.id, qty: 2 });
});

test('Remove line: "doodh hata do"', async () => {
  const { svc, shopId, byName } = await setup();
  const doodh = byName('Amul Doodh 500ml');
  const r = await svc.interpret(shopId, { transcript: 'doodh hata do', draft: [{ productId: doodh.id, qty: 1 }] });
  assert.deepEqual(r.actions[0], { type: 'remove_item', productId: doodh.id });
});

test('Misheard "Pearl" asks Parle-G or Parle Monaco', async () => {
  const { svc, shopId, byName } = await setup();
  const r = await svc.interpret(shopId, { transcript: 'ek pearl', draft: [] });
  assert.equal(r.actions[0].type, 'choose_product');
  const ids = r.actions[0].options.map((o) => o.productId).sort();
  assert.deepEqual(ids, [byName('Parle-G').id, byName('Parle Monaco').id].sort());
});

test('Ambiguous customer "Gupta ji" asks Ramesh or Suresh', async () => {
  const { svc, shopId } = await setup();
  const r = await svc.interpret(shopId, { transcript: 'Gupta ji ke khate mein likh do', draft: [] });
  assert.equal(r.actions[0].type, 'choose_customer');
  assert.equal(r.actions[0].options.length, 2);
});

test('Unknown product asks for a price', async () => {
  const { svc, shopId } = await setup();
  const r = await svc.interpret(shopId, { transcript: 'ek kurkure', draft: [] });
  assert.equal(r.actions[0].type, 'unknown_product');
});

test('Stock arrival: "Distributor se 2 peti Maggi aayi, 1300 rupaye, expiry March" → +96, stock 102', async () => {
  const { svc, shopId, byName } = await setup();
  const r = await svc.interpret(shopId, { transcript: 'Distributor se 2 peti Maggi aayi, 1300 rupaye, expiry March', draft: [] });
  const a = r.actions[0];
  assert.equal(a.type, 'add_stock');
  assert.equal(a.qty, 96);
  assert.equal(a.cost, 1300);
  assert.match(a.expiry, /^\d{4}-03-31$/);
  const res = await svc.addStock(shopId, a);
  assert.equal(res.product.stock, 102);
  assert.equal(res.product.id, byName('Maggi').id);
});

test('Queries and reminders', async () => {
  const { svc, shopId } = await setup();
  assert.equal((await svc.interpret(shopId, { transcript: 'Aaj kitni bikri hui?' })).actions[0].query, 'sales_today');
  assert.equal((await svc.interpret(shopId, { transcript: 'Kya khatam ho raha hai?' })).actions[0].query, 'low_stock');
  assert.equal((await svc.interpret(shopId, { transcript: 'Kya expire hone wala hai?' })).actions[0].query, 'expiring');
  const bal = (await svc.interpret(shopId, { transcript: 'Sharma ji ka kitna baaki hai?' })).actions[0];
  assert.equal(bal.query, 'balance');
  assert.ok(bal.customerId);
  const rem = (await svc.interpret(shopId, { transcript: 'Jinka 500 se zyada baaki hai, unko yaad dilao' })).actions[0];
  assert.deepEqual(rem, { type: 'remind', minAmount: 500 });
  const dues = await svc.dues(shopId, 500);
  assert.ok(dues.items.every((c) => c.balance >= 500));
});

test('Undo a credit bill restores stock and balance', async () => {
  const { store, svc, shopId, byName, cust } = await setup();
  const parle = byName('Parle-G');
  await svc.commitBill(shopId, { lines: [{ productId: parle.id, qty: 5 }], payment: 'credit', customerId: cust('Sharma ji').id });
  const { action } = await svc.lastAction(shopId);
  await svc.undo(shopId, action.id);
  const snap = await store.snapshot(shopId);
  assert.equal(snap.products.find((p) => p.id === parle.id).stock, 120);
  assert.equal(snap.customers.find((c) => c.name === 'Sharma ji').balance, 450);
});

test('Yes / no / undo words', async () => {
  const { svc, shopId } = await setup();
  assert.equal((await svc.interpret(shopId, { transcript: 'Haan, bhej do' })).actions[0].type, 'confirm');
  assert.equal((await svc.interpret(shopId, { transcript: 'nahi' })).actions[0].type, 'cancel');
  assert.equal((await svc.interpret(shopId, { transcript: 'Galat ho gaya' })).actions[0].type, 'undo');
});
