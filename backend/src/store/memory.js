// In-memory store: zero setup, resets on restart. Same interface as the Postgres store.
import { randomUUID } from 'node:crypto';
import { SEED_PRODUCTS, SEED_CUSTOMERS, SEED_DISTRIBUTORS, SEED_EXPIRING, isoDateFromNow } from '../seed.js';
import { money, round3 } from '../text.js';

export function createMemoryStore() {
  const shops = new Map();
  const now = () => new Date().toISOString();
  const get = (shopId) => {
    const s = shops.get(shopId);
    if (!s) throw Object.assign(new Error('Shop not found'), { status: 404, code: 'shop_not_found', expose: true });
    return s;
  };
  const clone = (x) => structuredClone(x);

  function seed(state) {
    state.distributors = SEED_DISTRIBUTORS.map(([name, phone]) => ({ id: randomUUID(), name, phone }));
    state.products = SEED_PRODUCTS.map(([name_en, name_hi, aliases, unit, pack_size, price, stock, reorder_level, reorder_qty, d]) => ({
      id: randomUUID(), name_en, name_hi, aliases, unit, pack_size, price, stock, reorder_level, reorder_qty, distributor_id: state.distributors[d].id,
    }));
    state.customers = SEED_CUSTOMERS.map(([name, name_hi, aliases, phone, balance]) => ({ id: randomUUID(), name, name_hi, aliases, phone, balance }));
    state.bills = [];
    state.ledger = [];
    state.actions = [];
    state.batches = SEED_EXPIRING.map(([pname, days, qty]) => {
      const p = state.products.find((x) => x.name_en === pname);
      return { id: randomUUID(), product_id: p.id, distributor_id: p.distributor_id, qty, cost: null, expiry: isoDateFromNow(days), created_at: now() };
    });
  }

  return {
    kind: 'memory',
    async init() {},

    async createShop(data) {
      const shop = { id: randomUUID(), name: data.name, owner_name: data.ownerName || '', phone: data.phone || '', address: data.address || '', language: data.language || 'hi', languages: data.languages || ['hi'], created_at: now() };
      const state = { shop };
      seed(state);
      shops.set(shop.id, state);
      return clone(shop);
    },

    async getShop(shopId) { return clone(get(shopId).shop); },

    async snapshot(shopId) {
      const s = get(shopId);
      return clone({ shop: s.shop, products: s.products, customers: s.customers, distributors: s.distributors });
    },

    async addCustomer(shopId, { name, phone }) {
      const s = get(shopId);
      const c = { id: randomUUID(), name, name_hi: '', aliases: [name.toLowerCase().replace(/\s+(ji|bhai|sahab|didi)$/i, '')], phone: phone || '', balance: 0 };
      s.customers.push(c);
      return clone(c);
    },

    // lines: [{productId|null, name, qty, price, amount}], already priced by the service
    async saveBill(shopId, { lines, total, payment, customerId }) {
      const s = get(shopId);
      const bill = { id: randomUUID(), customer_id: customerId || null, payment, total, items: lines, voided: false, created_at: now() };
      for (const l of lines) {
        if (!l.productId) continue;
        const p = s.products.find((x) => x.id === l.productId);
        p.stock = round3(p.stock - l.qty);
      }
      let customer = null;
      if (payment === 'credit') {
        customer = s.customers.find((c) => c.id === customerId);
        customer.balance = money(customer.balance + total);
        s.ledger.push({ id: randomUUID(), customer_id: customerId, bill_id: bill.id, amount: total, note: 'Bill', created_at: now() });
      }
      s.bills.push(bill);
      s.actions.push({ id: randomUUID(), type: 'bill', payload: { billId: bill.id }, undone: false, created_at: now() });
      return clone({ bill, customer });
    },

    // Customer pays udhaar: negative ledger entry + undoable action.
    async receivePayment(shopId, { customerId, amount }) {
      const s = get(shopId);
      const customer = s.customers.find((c) => c.id === customerId);
      if (!customer) throw Object.assign(new Error('Unknown customer'), { status: 400, expose: true });
      customer.balance = money(customer.balance - amount);
      s.ledger.push({ id: randomUUID(), customer_id: customerId, bill_id: null, amount: -amount, note: 'Payment', created_at: now() });
      s.actions.push({ id: randomUUID(), type: 'payment', payload: { customerId, amount }, undone: false, created_at: now() });
      return clone({ customer });
    },

    async saveStockArrival(shopId, { productId, qty, cost, expiry, distributorId }) {
      const s = get(shopId);
      const p = s.products.find((x) => x.id === productId);
      p.stock = round3(p.stock + qty);
      const batch = { id: randomUUID(), product_id: productId, distributor_id: distributorId || p.distributor_id, qty, cost, expiry, created_at: now() };
      s.batches.push(batch);
      s.actions.push({ id: randomUUID(), type: 'stock', payload: { batchId: batch.id, productId, qty }, undone: false, created_at: now() });
      return clone({ product: p, batch });
    },

    async billsSince(shopId, sinceIso) {
      return clone(get(shopId).bills.filter((b) => !b.voided && b.created_at >= sinceIso).reverse());
    },

    async expiringBatches(shopId, untilIso) {
      const s = get(shopId);
      const today = new Date().toISOString().slice(0, 10);
      return clone(
        s.batches
          .filter((b) => b.expiry && b.expiry >= today && b.expiry <= untilIso)
          .map((b) => ({ ...b, product: s.products.find((p) => p.id === b.product_id) }))
          .filter((b) => b.product && b.product.stock > 0)
          .sort((a, b) => a.expiry.localeCompare(b.expiry)),
      );
    },

    async lastAction(shopId) {
      const a = [...get(shopId).actions].reverse().find((x) => !x.undone);
      return a ? clone(a) : null;
    },

    async undoAction(shopId, actionId) {
      const s = get(shopId);
      const a = s.actions.find((x) => x.id === actionId && !x.undone);
      if (!a) throw Object.assign(new Error('Nothing to undo'), { status: 409, expose: true });
      if (a.type === 'bill') {
        const bill = s.bills.find((b) => b.id === a.payload.billId);
        for (const l of bill.items) {
          if (!l.productId) continue;
          const p = s.products.find((x) => x.id === l.productId);
          p.stock = round3(p.stock + l.qty);
        }
        if (bill.payment === 'credit') {
          const c = s.customers.find((x) => x.id === bill.customer_id);
          c.balance = money(c.balance - bill.total);
          s.ledger.push({ id: randomUUID(), customer_id: c.id, bill_id: bill.id, amount: -bill.total, note: 'Undo', created_at: now() });
        }
        bill.voided = true;
      } else if (a.type === 'stock') {
        const p = s.products.find((x) => x.id === a.payload.productId);
        p.stock = round3(p.stock - a.payload.qty);
        s.batches = s.batches.filter((b) => b.id !== a.payload.batchId);
      } else if (a.type === 'payment') {
        const c = s.customers.find((x) => x.id === a.payload.customerId);
        if (c) {
          c.balance = money(c.balance + a.payload.amount);
          s.ledger.push({ id: randomUUID(), customer_id: c.id, bill_id: null, amount: a.payload.amount, note: 'Undo', created_at: now() });
        }
      }
      a.undone = true;
      return clone(a);
    },

    async resetShop(shopId) {
      const s = get(shopId);
      seed(s);
      return true;
    },
  };
}
