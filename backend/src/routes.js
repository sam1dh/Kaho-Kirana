import express from 'express';
import { z } from 'zod';
import { makeService } from './service.js';
import { interpretWithLLM, llmEnabled, llmInfo } from './llm.js';
import { transcribe, sttEnabled } from './stt.js';

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const ShopBody = z.object({
  name: z.string().trim().min(1).max(80),
  ownerName: z.string().trim().max(80).optional().default(''),
  phone: z.string().trim().max(15).optional().default(''),
  address: z.string().trim().max(200).optional().default(''),
  language: z.string().max(5).optional().default('hi'),
  languages: z.array(z.string().max(5)).max(2).optional(),
});
const InterpretBody = z.object({
  transcript: z.string().trim().min(1).max(500),
  draft: z.array(z.object({ productId: z.string(), qty: z.number().positive() })).max(100).optional().default([]),
  language: z.string().max(5).optional(),
});
const BillBody = z.object({
  lines: z.array(z.object({ productId: z.string().nullable().optional(), name: z.string().optional(), price: z.number().optional(), qty: z.number().positive() })).min(1).max(100),
  payment: z.enum(['cash', 'upi', 'credit']),
  customerId: z.string().nullable().optional(),
});
const StockBody = z.object({ productId: z.string(), qty: z.number().positive(), cost: z.number().min(0).optional(), expiry: z.string().nullable().optional() });
const CustomerBody = z.object({ name: z.string().trim().min(1).max(80), phone: z.string().trim().max(15).optional() });
const PaymentBody = z.object({ customerId: z.string().min(1), amount: z.number().positive().max(10000000) });

function validate(schema, body) {
  const r = schema.safeParse(body);
  if (!r.success) throw Object.assign(new Error(r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')), { status: 400, expose: true });
  return r.data;
}

export function buildRouter(store) {
  const svc = makeService(store, { llm: llmEnabled() ? interpretWithLLM : null });
  const r = express.Router();

  const shop = ah(async (req, res, next) => {
    const id = req.get('x-shop-id');
    if (!id) return res.status(404).json({ error: 'Shop not found', code: 'shop_not_found' });
    try {
      await store.getShop(id);
    } catch (e) {
      if (e.status === 404 || /invalid input syntax for type uuid/.test(e.message)) return res.status(404).json({ error: 'Shop not found', code: 'shop_not_found' });
      throw e;
    }
    req.shopId = id;
    next();
  });

  r.get('/health', (req, res) => res.json({ ok: true }));
  r.get('/config', (req, res) => res.json({ llm: llmInfo(), stt: sttEnabled() ? 'sarvam' : 'browser', store: store.kind }));

  r.post('/shops', ah(async (req, res) => {
    const body = validate(ShopBody, req.body);
    const created = await store.createShop(body);
    res.status(201).json({ shop: created, snapshot: await store.snapshot(created.id) });
  }));

  r.get('/snapshot', shop, ah(async (req, res) => res.json(await store.snapshot(req.shopId))));

  r.post('/interpret', shop, ah(async (req, res) => {
    const body = validate(InterpretBody, req.body);
    res.json(await svc.interpret(req.shopId, body));
  }));

  r.get('/bills', shop, ah(async (req, res) => res.json(await svc.todayBills(req.shopId))));
  r.post('/bills', shop, ah(async (req, res) => {
    const body = validate(BillBody, req.body);
    res.status(201).json(await svc.commitBill(req.shopId, body));
  }));

  r.post('/stock/arrivals', shop, ah(async (req, res) => {
    const body = validate(StockBody, req.body);
    res.status(201).json(await svc.addStock(req.shopId, body));
  }));

  r.post('/customers', shop, ah(async (req, res) => {
    const body = validate(CustomerBody, req.body);
    res.status(201).json({ customer: await store.addCustomer(req.shopId, body), snapshot: await store.snapshot(req.shopId) });
  }));
  r.post('/customers/payments', shop, ah(async (req, res) => {
    const body = validate(PaymentBody, req.body);
    res.status(201).json(await svc.receivePayment(req.shopId, body));
  }));
  r.get('/customers/dues', shop, ah(async (req, res) => res.json(await svc.dues(req.shopId, Number(req.query.min ?? 500)))));

  r.get('/summary', shop, ah(async (req, res) => res.json(await svc.summary(req.shopId))));
  r.get('/query/:type', shop, ah(async (req, res) => res.json(await svc.query(req.shopId, req.params.type, { customerId: req.query.customerId }))));

  r.get('/actions/last', shop, ah(async (req, res) => res.json(await svc.lastAction(req.shopId))));
  r.post('/actions/undo', shop, ah(async (req, res) => res.json(await svc.undo(req.shopId, String(req.body?.id || '')))));

  r.post('/reset', shop, ah(async (req, res) => {
    await store.resetShop(req.shopId);
    res.json({ ok: true, snapshot: await store.snapshot(req.shopId) });
  }));

  r.post('/stt', express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '8mb' }), ah(async (req, res) => {
    if (!req.body?.length) return res.status(400).json({ error: 'No audio' });
    res.json(await transcribe(req.body, req.get('content-type'), String(req.query.lang || 'hi-IN')));
  }));

  return r;
}
