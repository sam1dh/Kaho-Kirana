// Turns raw actions (from LLM or rule parser) into resolved actions with catalog IDs and pack quantities.
// All matching and unit conversion happens here, in code, never in the LLM.

import { findBest, toPacks, parseExpiry, money, normalize } from './text.js';

const CONFIDENCE_MIN = 0.7;

export function resolveActions(raw, snapshot, draft = [], transcript = '') {
  const { products, customers } = snapshot;
  const byId = new Map(products.map((p) => [p.id, p]));
  const draftProducts = draft.map((l) => byId.get(l.productId)).filter(Boolean);
  const spoken = normalize(transcript);
  const out = [];

  const matchProduct = (name, preferDraft = false) => {
    if (preferDraft && draftProducts.length) {
      const r = findBest(name, draftProducts);
      if (r.match) return r;
    }
    return findBest(name, products);
  };
  const matchCustomer = (name) => {
    // The LLM sometimes expands "Gupta ji" to "Gupta ji (Ramesh)" even when the shopkeeper
    // only said "Gupta ji". Match the base name so the app still asks which Gupta.
    const expanded = String(name || '').match(/^(.+?)\s*\((.+)\)$/);
    let query = name;
    if (expanded && !spoken.includes(normalize(expanded[2]))) query = expanded[1].trim();
    return findBest(query, customers.map((c) => ({ ...c, name_en: c.name })), { stripHonorifics: true });
  };

  for (const a of raw) {
    if (a.confidence !== undefined && a.confidence < CONFIDENCE_MIN && a.type !== 'clarify') {
      out.push({ type: 'clarify', reason: 'low_confidence', heard: a.product || '' });
      continue;
    }
    switch (a.type) {
      case 'add_item': {
        if (!a.product) { out.push({ type: 'clarify', reason: 'no_product' }); break; }
        const r = matchProduct(a.product);
        const qtyDefaulted = !(Number(a.quantity) > 0);
        if (r.ambiguous) {
          out.push({ type: 'choose_product', then: 'add', heard: a.product, options: r.candidates.map((p) => ({ productId: p.id, qty: toPacks(p, a.quantity, a.unit) })), qtyDefaulted });
        } else if (!r.match) {
          out.push({ type: 'unknown_product', name: a.product, qty: Number(a.quantity) > 0 ? Number(a.quantity) : 1 });
        } else {
          out.push({ type: 'add_item', productId: r.match.id, qty: toPacks(r.match, a.quantity, a.unit), qtyDefaulted, heard: a.product });
        }
        break;
      }
      case 'edit_item': {
        if (!(Number(a.quantity) > 0)) { out.push({ type: 'clarify', reason: 'no_quantity' }); break; }
        if (!a.product) {
          const last = draftProducts[draftProducts.length - 1];
          out.push({ type: 'edit_item', productId: last ? last.id : null, qty: last ? toPacks(last, a.quantity, a.unit) : Number(a.quantity) });
          break;
        }
        const r = matchProduct(a.product, true);
        if (r.ambiguous) out.push({ type: 'choose_product', then: 'edit', heard: a.product, options: r.candidates.map((p) => ({ productId: p.id, qty: toPacks(p, a.quantity, a.unit) })) });
        else if (!r.match) out.push({ type: 'clarify', reason: 'unknown_product', heard: a.product });
        else out.push({ type: 'edit_item', productId: r.match.id, qty: toPacks(r.match, a.quantity, a.unit) });
        break;
      }
      case 'remove_item': {
        const r = a.product ? matchProduct(a.product, true) : { match: draftProducts[draftProducts.length - 1] };
        if (r.ambiguous) out.push({ type: 'choose_product', then: 'remove', heard: a.product, options: r.candidates.map((p) => ({ productId: p.id, qty: 0 })) });
        else if (!r.match) out.push({ type: 'clarify', reason: 'unknown_product', heard: a.product });
        else out.push({ type: 'remove_item', productId: r.match.id });
        break;
      }
      case 'set_payment': {
        const method = ['cash', 'upi', 'credit'].includes(a.payment) ? a.payment : null;
        if (!method) { out.push({ type: 'clarify', reason: 'payment' }); break; }
        if (method !== 'credit') { out.push({ type: 'set_payment', method }); break; }
        if (!a.customer) { out.push({ type: 'choose_customer', then: { type: 'set_payment', method }, options: [], reason: 'missing' }); break; }
        const r = matchCustomer(a.customer);
        if (r.ambiguous) out.push({ type: 'choose_customer', then: { type: 'set_payment', method }, heard: a.customer, options: r.candidates.map((c) => c.id) });
        else if (!r.match) out.push({ type: 'unknown_customer', name: titleCase(a.customer), then: { type: 'set_payment', method } });
        else out.push({ type: 'set_payment', method, customerId: r.match.id });
        break;
      }
      case 'receive_payment': {
        const amount = money(Number(a.amount));
        if (!(amount > 0)) { out.push({ type: 'clarify', reason: 'amount', heard: a.customer || '' }); break; }
        if (!a.customer) { out.push({ type: 'choose_customer', then: { type: 'receive_payment', amount }, options: [], reason: 'missing' }); break; }
        const r = matchCustomer(a.customer);
        if (r.ambiguous) out.push({ type: 'choose_customer', then: { type: 'receive_payment', amount }, heard: a.customer, options: r.candidates.map((c) => c.id) });
        else if (!r.match) out.push({ type: 'unknown_customer', name: titleCase(a.customer), then: { type: 'receive_payment', amount } });
        else out.push({ type: 'receive_payment', customerId: r.match.id, amount });
        break;
      }
      case 'add_stock': {
        const r = matchProduct(a.product || '');
        if (r.ambiguous) { out.push({ type: 'clarify', reason: 'ambiguous_product', heard: a.product, options: r.candidates.map((p) => p.id) }); break; }
        if (!r.match) { out.push({ type: 'clarify', reason: 'unknown_product', heard: a.product }); break; }
        out.push({ type: 'add_stock', productId: r.match.id, qty: toPacks(r.match, a.quantity, a.unit), cost: Number(a.amount) || 0, expiry: parseExpiry(a.expiry) });
        break;
      }
      case 'query': {
        const q = ['sales_today', 'low_stock', 'balance', 'expiring', 'top_items'].includes(a.query) ? a.query : null;
        if (!q) { out.push({ type: 'clarify', reason: 'query' }); break; }
        if (q !== 'balance') { out.push({ type: 'query', query: q }); break; }
        if (!a.customer) { out.push({ type: 'query', query: 'dues' }); break; }
        const r = matchCustomer(a.customer);
        if (r.ambiguous) out.push({ type: 'choose_customer', then: { type: 'query', query: 'balance' }, heard: a.customer, options: r.candidates.map((c) => c.id) });
        else if (!r.match) out.push({ type: 'clarify', reason: 'unknown_customer', heard: a.customer });
        else out.push({ type: 'query', query: 'balance', customerId: r.match.id });
        break;
      }
      case 'reorder': {
        const r = a.product ? matchProduct(a.product) : { match: null };
        out.push({ type: 'reorder', productId: r.match ? r.match.id : null });
        break;
      }
      case 'remind':
        out.push({ type: 'remind', minAmount: Number(a.amount) > 0 ? Number(a.amount) : 500 });
        break;
      case 'undo':
      case 'confirm':
      case 'cancel':
        out.push({ type: a.type });
        break;
      default:
        out.push({ type: 'clarify', reason: 'unknown' });
    }
  }
  return out;
}

const titleCase = (s) => String(s).replace(/\b\w/g, (c) => c.toUpperCase());
