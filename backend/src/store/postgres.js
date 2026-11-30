// Postgres store (Supabase). Uses real transactions so stock, bills and udhaar never drift apart.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { SEED_PRODUCTS, SEED_CUSTOMERS, SEED_DISTRIBUTORS, SEED_EXPIRING, isoDateFromNow } from '../seed.js';

pg.types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v))); // numeric → number
pg.types.setTypeParser(1082, (v) => v); // date → 'YYYY-MM-DD'

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const notFound = () => Object.assign(new Error('Shop not found'), { status: 404, code: 'shop_not_found', expose: true });

// Supabase's pooler occasionally drops an idle pooled connection, which surfaces as ECONNRESET
// on the next read. Reads are safe to repeat; writes must stay inside tx() and are never retried.
const TRANSIENT = new Set(['ECONNRESET', 'ECONNREFUSED', 'EPIPE', 'ETIMEDOUT', '08000', '08003', '08006', '57P01', '57P03']);

export async function retryRead(fn, tries = 3) {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries - 1 || !TRANSIENT.has(e.code)) throw e;
      await new Promise((r) => setTimeout(r, 100 * (i + 1)));
    }
  }
}

export function createPostgresStore(connectionString) {
  const pool = new pg.Pool({
    connectionString,
    ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : { rejectUnauthorized: false },
    max: 5,
  });

  async function tx(fn, tries = 2) {
    for (let attempt = 0; ; attempt++) {
      let client;
      try {
        client = await pool.connect();
      } catch (e) {
        if (attempt < tries - 1 && TRANSIENT.has(e.code)) continue;
        throw e;
      }
      let commitSent = false;
      let dead = false;
      try {
        await client.query('begin');
        const r = await fn(client);
        commitSent = true;
        await client.query('commit');
        return r;
      } catch (e) {
        dead = TRANSIENT.has(e.code);
        try {
          await client.query('rollback');
        } catch {
          dead = true; // socket already gone; the server rolled the transaction back
        }
        // Replaying is safe only if COMMIT was never sent. Once it was, the outcome is unknown
        // (the commit may have landed), so surface the error instead of risking a double write.
        if (attempt < tries - 1 && !commitSent && TRANSIENT.has(e.code)) continue;
        throw e;
      } finally {
        client.release(dead || undefined);
      }
    }
  }

  // One round trip per table instead of one per row: on a hosted pooler each query costs
  // ~0.5-1s, so a 30-query seed made onboarding take 20+ seconds.
  function multiInsert(table, cols, rows) {
    const params = [];
    const tuples = rows.map((row) => `(${row.map((v) => `$${params.push(v)}`).join(',')})`);
    return { sql: `insert into ${table}(${cols.join(',')}) values ${tuples.join(',')}`, params };
  }

  async function seed(c, shopId) {
    await c.query(
      `with a as (delete from action_log where shop_id=$1),
            l as (delete from ledger_entries where shop_id=$1),
            b as (delete from bills where shop_id=$1),
            s as (delete from stock_batches where shop_id=$1),
            p as (delete from products where shop_id=$1),
            cu as (delete from customers where shop_id=$1)
       delete from distributors where shop_id=$1`,
      [shopId],
    );

    const dq = multiInsert('distributors', ['shop_id', 'name', 'phone'],
      SEED_DISTRIBUTORS.map(([name, phone]) => [shopId, name, phone]));
    const dRes = await c.query(`${dq.sql} returning id, name`, dq.params);
    const dIds = SEED_DISTRIBUTORS.map(([name]) => dRes.rows.find((r) => r.name === name).id);

    const pq = multiInsert('products',
      ['shop_id', 'name_en', 'name_hi', 'aliases', 'unit', 'pack_size', 'price', 'stock', 'reorder_level', 'reorder_qty', 'distributor_id'],
      SEED_PRODUCTS.map(([name_en, name_hi, aliases, unit, pack_size, price, stock, reorder_level, reorder_qty, d]) =>
        [shopId, name_en, name_hi, aliases, unit, pack_size, price, stock, reorder_level, reorder_qty, dIds[d]]));
    const pRes = await c.query(`${pq.sql} returning id, name_en`, pq.params);
    const pIds = Object.fromEntries(pRes.rows.map((r) => [r.name_en, { id: r.id }]));
    SEED_PRODUCTS.forEach(([name_en, , , , , , , , , d]) => { pIds[name_en].d = dIds[d]; });

    const cq = multiInsert('customers', ['shop_id', 'name', 'name_hi', 'aliases', 'phone', 'balance'],
      SEED_CUSTOMERS.map(([name, name_hi, aliases, phone, balance]) => [shopId, name, name_hi, aliases, phone, balance]));
    await c.query(cq.sql, cq.params);

    const bq = multiInsert('stock_batches', ['shop_id', 'product_id', 'distributor_id', 'qty', 'expiry'],
      SEED_EXPIRING.map(([pname, days, qty]) => [shopId, pIds[pname].id, pIds[pname].d, qty, isoDateFromNow(days)]));
    await c.query(bq.sql, bq.params);
  }

  return {
    kind: 'postgres',

    async init() {
      const sql = fs.readFileSync(path.resolve(__dirname, '../../db/schema.sql'), 'utf8');
      await pool.query(sql);
    },

    async createShop(data) {
      return tx(async (c) => {
        const { rows } = await c.query(
          'insert into shops(name,owner_name,phone,address,language,languages) values($1,$2,$3,$4,$5,$6) returning *',
          [data.name, data.ownerName || '', data.phone || '', data.address || '', data.language || 'hi', data.languages || ['hi']],
        );
        await seed(c, rows[0].id);
        return rows[0];
      });
    },

    async getShop(shopId) {
      const { rows } = await retryRead(() => pool.query('select * from shops where id=$1', [shopId]));
      if (!rows[0]) throw notFound();
      return rows[0];
    },

    async snapshot(shopId) {
      const shop = await this.getShop(shopId);
      const [p, c, d] = await Promise.all([
        retryRead(() => pool.query('select * from products where shop_id=$1 order by name_en', [shopId])),
        retryRead(() => pool.query('select * from customers where shop_id=$1 order by name', [shopId])),
        retryRead(() => pool.query('select * from distributors where shop_id=$1 order by name', [shopId])),
      ]);
      return { shop, products: p.rows, customers: c.rows, distributors: d.rows };
    },

    async addCustomer(shopId, { name, phone }) {
      const alias = name.toLowerCase().replace(/\s+(ji|bhai|sahab|didi)$/i, '');
      const { rows } = await pool.query('insert into customers(shop_id,name,aliases,phone) values($1,$2,$3,$4) returning *', [shopId, name, [alias], phone || '']);
      return rows[0];
    },

    async saveBill(shopId, { lines, total, payment, customerId }) {
      return tx(async (c) => {
        const { rows: [bill] } = await c.query(
          'insert into bills(shop_id,customer_id,payment,total,items) values($1,$2,$3,$4,$5) returning *',
          [shopId, customerId || null, payment, total, JSON.stringify(lines)],
        );
        for (const l of lines) {
          if (l.productId) await c.query('update products set stock = stock - $1 where id=$2 and shop_id=$3', [l.qty, l.productId, shopId]);
        }
        let customer = null;
        if (payment === 'credit') {
          const r = await c.query('update customers set balance = balance + $1 where id=$2 and shop_id=$3 returning *', [total, customerId, shopId]);
          customer = r.rows[0];
          await c.query('insert into ledger_entries(shop_id,customer_id,bill_id,amount,note) values($1,$2,$3,$4,$5)', [shopId, customerId, bill.id, total, 'Bill']);
        }
        await c.query('insert into action_log(shop_id,type,payload) values($1,$2,$3)', [shopId, 'bill', { billId: bill.id }]);
        return { bill, customer };
      });
    },

    // Customer pays udhaar: negative ledger entry + undoable action.
    async receivePayment(shopId, { customerId, amount }) {
      return tx(async (c) => {
        const { rows: [customer] } = await c.query(
          'update customers set balance = balance - $1 where id=$2 and shop_id=$3 returning *',
          [amount, customerId, shopId],
        );
        if (!customer) throw Object.assign(new Error('Unknown customer'), { status: 400, expose: true });
        await c.query('insert into ledger_entries(shop_id,customer_id,amount,note) values($1,$2,$3,$4)', [shopId, customerId, -amount, 'Payment']);
        await c.query('insert into action_log(shop_id,type,payload) values($1,$2,$3)', [shopId, 'payment', { customerId, amount }]);
        return { customer };
      });
    },

    async saveStockArrival(shopId, { productId, qty, cost, expiry, distributorId }) {
      return tx(async (c) => {
        const { rows: [product] } = await c.query('update products set stock = stock + $1 where id=$2 and shop_id=$3 returning *', [qty, productId, shopId]);
        const { rows: [batch] } = await c.query(
          'insert into stock_batches(shop_id,product_id,distributor_id,qty,cost,expiry) values($1,$2,$3,$4,$5,$6) returning *',
          [shopId, productId, distributorId || product.distributor_id, qty, cost || null, expiry || null],
        );
        await c.query('insert into action_log(shop_id,type,payload) values($1,$2,$3)', [shopId, 'stock', { batchId: batch.id, productId, qty }]);
        return { product, batch };
      });
    },

    async billsSince(shopId, sinceIso) {
      const { rows } = await pool.query('select * from bills where shop_id=$1 and not voided and created_at >= $2 order by created_at desc', [shopId, sinceIso]);
      return rows.map((b) => ({ ...b, created_at: new Date(b.created_at).toISOString() }));
    },

    async expiringBatches(shopId, untilIso) {
      const { rows } = await pool.query(
        `select b.*, row_to_json(p.*) as product from stock_batches b join products p on p.id=b.product_id
         where b.shop_id=$1 and b.expiry is not null and b.expiry >= current_date and b.expiry <= $2 and p.stock > 0
         order by b.expiry`,
        [shopId, untilIso],
      );
      return rows;
    },

    async lastAction(shopId) {
      const { rows } = await pool.query('select * from action_log where shop_id=$1 and not undone order by created_at desc limit 1', [shopId]);
      return rows[0] || null;
    },

    async undoAction(shopId, actionId) {
      return tx(async (c) => {
        const { rows: [a] } = await c.query('select * from action_log where id=$1 and shop_id=$2 and not undone for update', [actionId, shopId]);
        if (!a) throw Object.assign(new Error('Nothing to undo'), { status: 409, expose: true });
        if (a.type === 'bill') {
          const { rows: [bill] } = await c.query('select * from bills where id=$1 for update', [a.payload.billId]);
          for (const l of bill.items) if (l.productId) await c.query('update products set stock = stock + $1 where id=$2', [l.qty, l.productId]);
          if (bill.payment === 'credit') {
            await c.query('update customers set balance = balance - $1 where id=$2', [bill.total, bill.customer_id]);
            await c.query('insert into ledger_entries(shop_id,customer_id,bill_id,amount,note) values($1,$2,$3,$4,$5)', [shopId, bill.customer_id, bill.id, -bill.total, 'Undo']);
          }
          await c.query('update bills set voided=true where id=$1', [bill.id]);
        } else if (a.type === 'stock') {
          await c.query('update products set stock = stock - $1 where id=$2', [a.payload.qty, a.payload.productId]);
          await c.query('delete from stock_batches where id=$1', [a.payload.batchId]);
        } else if (a.type === 'payment') {
          await c.query('update customers set balance = balance + $1 where id=$2 and shop_id=$3', [a.payload.amount, a.payload.customerId, shopId]);
          await c.query('insert into ledger_entries(shop_id,customer_id,amount,note) values($1,$2,$3,$4)', [shopId, a.payload.customerId, a.payload.amount, 'Undo']);
        }
        await c.query('update action_log set undone=true where id=$1', [a.id]);
        return a;
      });
    },

    async resetShop(shopId) {
      await this.getShop(shopId);
      await tx((c) => seed(c, shopId));
      return true;
    },
  };
}
