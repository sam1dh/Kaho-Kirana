// Business logic. All money / stock arithmetic lives here (never in the LLM).
import { parseRules } from './ruleParser.js';
import { resolveActions } from './resolve.js';
import { money, round3 } from './text.js';

const bad = (msg) => Object.assign(new Error(msg), { status: 400, expose: true });
const TZ_MIN = Number(process.env.SHOP_TZ_OFFSET_MIN ?? 330);

export function startOfShopDayIso(now = Date.now()) {
  const local = now + TZ_MIN * 60000;
  const dayStart = Math.floor(local / 86400000) * 86400000;
  return new Date(dayStart - TZ_MIN * 60000).toISOString();
}

export function makeService(store, { llm = null } = {}) {
  return {
    async interpret(shopId, { transcript, draft = [] }) {
      const snapshot = await store.snapshot(shopId);
      let raw;
      let source = 'rules';
      if (llm) {
        try {
          raw = await llm(transcript, snapshot, draft);
          source = raw.source || 'llm';
        } catch (e) {
          console.warn('[interpret] LLM failed, falling back to rules:', e.message);
        }
      }
      if (!raw) raw = parseRules(transcript);
      const actions = resolveActions(raw.actions || [], snapshot, draft, transcript);
      return { actions, reply_text: raw.reply_text || '', reply_language: raw.reply_language || '', source };
    },

    async commitBill(shopId, { lines = [], payment, customerId }) {
      if (!['cash', 'upi', 'credit'].includes(payment)) throw bad('Invalid payment method');
      if (!lines.length) throw bad('Bill is empty');
      const snap = await store.snapshot(shopId);
      const products = new Map(snap.products.map((p) => [p.id, p]));
      if (payment === 'credit' && !snap.customers.some((c) => c.id === customerId)) throw bad('Customer required for udhaar');
      const priced = lines.map((l) => {
        const qty = round3(l.qty);
        if (!(qty > 0)) throw bad('Quantity must be positive');
        if (l.productId) {
          const p = products.get(l.productId);
          if (!p) throw bad('Unknown product');
          return { productId: p.id, name: p.name_en, name_hi: p.name_hi, qty, price: Number(p.price), amount: money(qty * Number(p.price)) };
        }
        const price = Number(l.price);
        if (!l.name || !(price > 0)) throw bad('Custom item needs name and price');
        return { productId: null, name: String(l.name).slice(0, 80), name_hi: '', qty, price, amount: money(qty * price) };
      });
      const total = money(priced.reduce((s, l) => s + l.amount, 0));
      const { bill, customer } = await store.saveBill(shopId, { lines: priced, total, payment, customerId: payment === 'credit' ? customerId : null });
      const after = await store.snapshot(shopId);
      const lowStock = after.products.filter((p) => priced.some((l) => l.productId === p.id) && p.stock <= p.reorder_level);
      return { bill, customer, lowStock, snapshot: after };
    },

    // Customer pays part/all of their udhaar. Creates a negative ledger entry; needs confirmation in the UI.
    async receivePayment(shopId, { customerId, amount }) {
      const amt = money(amount);
      if (!(amt > 0)) throw bad('Amount must be positive');
      const snap = await store.snapshot(shopId);
      if (!snap.customers.some((c) => c.id === customerId)) throw bad('Unknown customer');
      const res = await store.receivePayment(shopId, { customerId, amount: amt });
      return { ...res, snapshot: await store.snapshot(shopId) };
    },

    async addStock(shopId, { productId, qty, cost = 0, expiry = null }) {
      if (!(Number(qty) > 0)) throw bad('Quantity must be positive');
      const snap = await store.snapshot(shopId);
      if (!snap.products.some((p) => p.id === productId)) throw bad('Unknown product');
      const res = await store.saveStockArrival(shopId, { productId, qty: round3(qty), cost: money(cost || 0), expiry });
      return { ...res, snapshot: await store.snapshot(shopId) };
    },

    async summary(shopId) {
      const [snap, bills, expiring] = await Promise.all([
        store.snapshot(shopId),
        store.billsSince(shopId, startOfShopDayIso()),
        store.expiringBatches(shopId, new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)),
      ]);
      const sum = (m) => money(bills.filter((b) => !m || b.payment === m).reduce((s, b) => s + Number(b.total), 0));
      const dues = snap.customers.filter((c) => c.balance > 0);
      return {
        sales: { total: sum(), count: bills.length, cash: sum('cash'), upi: sum('upi'), credit: sum('credit') },
        lowStock: snap.products.filter((p) => p.stock <= p.reorder_level).sort((a, b) => a.stock / a.reorder_level - b.stock / b.reorder_level),
        expiring: expiring.map((b) => ({ productId: b.product_id, name: b.product.name_en, name_hi: b.product.name_hi, expiry: b.expiry, qty: b.qty })),
        dues: { total: money(dues.reduce((s, c) => s + c.balance, 0)), count: dues.length },
      };
    },

    async query(shopId, type, { customerId } = {}) {
      if (type === 'sales_today') return (await this.summary(shopId)).sales;
      if (type === 'low_stock') return { items: (await this.summary(shopId)).lowStock };
      if (type === 'expiring') return { items: (await this.summary(shopId)).expiring };
      if (type === 'dues') return this.dues(shopId, 1);
      if (type === 'top_items') {
        const bills = await store.billsSince(shopId, new Date(Date.now() - 7 * 86400000).toISOString());
        const agg = new Map();
        for (const b of bills) for (const l of b.items) {
          const k = l.productId || l.name;
          const cur = agg.get(k) || { name: l.name, name_hi: l.name_hi, qty: 0, amount: 0 };
          cur.qty = round3(cur.qty + l.qty);
          cur.amount = money(cur.amount + l.amount);
          agg.set(k, cur);
        }
        return { items: [...agg.values()].sort((a, b) => b.amount - a.amount).slice(0, 5) };
      }
      if (type === 'balance') {
        const snap = await store.snapshot(shopId);
        const c = snap.customers.find((x) => x.id === customerId);
        if (!c) throw bad('Unknown customer');
        return { customer: c };
      }
      throw bad('Unknown query');
    },

    async dues(shopId, min = 500) {
      const snap = await store.snapshot(shopId);
      const items = snap.customers.filter((c) => c.balance >= Number(min) && c.balance > 0).sort((a, b) => b.balance - a.balance);
      return { items, min: Number(min), shop: snap.shop };
    },

    async todayBills(shopId) {
      return { items: await store.billsSince(shopId, startOfShopDayIso()) };
    },

    async lastAction(shopId) {
      const a = await store.lastAction(shopId);
      if (!a) return { action: null };
      // Attach a human summary for the confirmation sheet
      if (a.type === 'bill') {
        const bills = await store.billsSince(shopId, '1970-01-01T00:00:00.000Z');
        const bill = bills.find((b) => b.id === a.payload.billId);
        return { action: { ...a, bill } };
      }
      return { action: a };
    },

    async undo(shopId, actionId) {
      const a = await store.undoAction(shopId, actionId);
      return { undone: a, snapshot: await store.snapshot(shopId) };
    },
  };
}
