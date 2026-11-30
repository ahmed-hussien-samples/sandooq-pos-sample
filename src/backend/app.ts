import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { db, getSetting, setSetting, nextReceiptNo } from './db.js';
import { authenticate, requireRole, findUserByEmail, verifyPassword, signToken } from './auth.js';

export const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const round2 = (n: number) => Math.round(n * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);

/* ---------------------------------- auth --------------------------------- */

app.post('/api/auth/login', (req, res) => {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Email and password are required' });
  const user = findUserByEmail(parsed.data.email);
  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  const safe = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.json({ token: signToken(safe), user: safe });
});

app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: req.user }));

/* -------------------------------- dashboard ------------------------------ */

app.get('/api/dashboard', authenticate, (_req, res) => {
  const day = today();
  const salesToday = db.prepare("SELECT COALESCE(SUM(total),0) AS total, COUNT(*) AS count FROM sales WHERE date(created_at)=? AND status='completed'").get(day) as { total: number; count: number };
  const lowStock = db.prepare('SELECT COUNT(*) AS c FROM products WHERE active=1 AND stock <= reorder_level').get() as { c: number };
  const stockValue = db.prepare('SELECT COALESCE(SUM(stock*cost),0) AS v FROM products WHERE active=1').get() as { v: number };
  const top = db.prepare(`SELECT p.name, p.name_ar, SUM(si.qty) AS qty, SUM(si.line_total) AS revenue
    FROM sale_items si JOIN sales s ON s.id=si.sale_id LEFT JOIN products p ON p.id=si.product_id
    WHERE date(s.created_at) >= date('now','-6 days') AND s.status='completed'
    GROUP BY si.name ORDER BY revenue DESC LIMIT 5`).all();
  const recent = db.prepare(`SELECT s.id, s.receipt_no, s.customer_name, s.total, s.payment_method, s.created_at, u.name AS cashier,
    (SELECT COUNT(*) FROM sale_items WHERE sale_id=s.id) AS items
    FROM sales s LEFT JOIN users u ON u.id=s.user_id ORDER BY s.id DESC LIMIT 6`).all();
  const week = db.prepare(`SELECT date(created_at) AS day, SUM(total) AS total FROM sales
    WHERE date(created_at) >= date('now','-13 days') AND status='completed' GROUP BY 1 ORDER BY 1`).all();
  res.json({
    today: { total: round2(salesToday.total), count: salesToday.count, average: salesToday.count ? round2(salesToday.total / salesToday.count) : 0 },
    lowStockCount: lowStock.c, stockValue: round2(stockValue.v),
    topProducts: top, recentSales: recent, salesByDay: week,
    productCount: (db.prepare('SELECT COUNT(*) AS c FROM products WHERE active=1').get() as { c: number }).c,
  });
});

/* -------------------------------- categories ----------------------------- */

app.get('/api/categories', authenticate, (_req, res) => {
  res.json(db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id AND p.active=1) AS products
    FROM categories c ORDER BY c.sort, c.name`).all());
});

app.post('/api/categories', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const parsed = z.object({ name: z.string().min(1), name_ar: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Name in both languages is required' });
  const info = db.prepare('INSERT INTO categories (name, name_ar) VALUES (?,?)').run(parsed.data.name, parsed.data.name_ar);
  res.status(201).json(db.prepare('SELECT * FROM categories WHERE id=?').get(info.lastInsertRowid));
});

/* --------------------------------- products ------------------------------ */

app.get('/api/products', authenticate, (req, res) => {
  const q = String(req.query.q || '').trim();
  const category = Number(req.query.category || 0);
  const lowOnly = String(req.query.low || '') === '1';
  const rows = db.prepare(`SELECT p.*, c.name AS category, c.name_ar AS category_ar FROM products p
    LEFT JOIN categories c ON c.id=p.category_id
    WHERE p.active=1
      AND (? = '' OR p.name LIKE ? OR p.name_ar LIKE ? OR p.sku LIKE ? OR IFNULL(p.barcode,'') LIKE ?)
      AND (? = 0 OR p.category_id = ?)
      AND (? = 0 OR p.stock <= p.reorder_level)
    ORDER BY p.name`).all(q, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, category, category, lowOnly ? 1 : 0);
  res.json(rows);
});

const productSchema = z.object({
  sku: z.string().min(1), barcode: z.string().optional().nullable(),
  name: z.string().min(1), name_ar: z.string().min(1),
  category_id: z.number().int().positive().optional().nullable(),
  unit: z.string().default('piece'), cost: z.number().min(0), price: z.number().min(0),
  stock: z.number().default(0), reorder_level: z.number().default(0),
});

app.post('/api/products', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Check the product fields', details: parsed.error.flatten() });
  const d = parsed.data;
  const exists = db.prepare('SELECT id FROM products WHERE sku=?').get(d.sku);
  if (exists) return res.status(409).json({ error: 'That SKU is already used' });
  const info = db.prepare(`INSERT INTO products (sku,barcode,name,name_ar,category_id,unit,cost,price,stock,reorder_level)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(d.sku, d.barcode ?? null, d.name, d.name_ar, d.category_id ?? null, d.unit, d.cost, d.price, d.stock, d.reorder_level);
  if (d.stock !== 0) {
    db.prepare('INSERT INTO stock_movements (product_id, kind, qty, note, user_id) VALUES (?,?,?,?,?)')
      .run(info.lastInsertRowid, 'in', d.stock, 'Opening stock', req.user!.id);
  }
  res.status(201).json(db.prepare('SELECT * FROM products WHERE id=?').get(info.lastInsertRowid));
});

app.patch('/api/products/:id', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare('SELECT * FROM products WHERE id=?').get(id) as Record<string, unknown> | undefined;
  if (!current) return res.status(404).json({ error: 'Product not found' });
  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Check the product fields' });
  const d = { ...current, ...parsed.data } as Record<string, unknown>;
  db.prepare(`UPDATE products SET sku=?,barcode=?,name=?,name_ar=?,category_id=?,unit=?,cost=?,price=?,stock=?,reorder_level=? WHERE id=?`)
    .run(d.sku as string, (d.barcode as string) ?? null, d.name as string, d.name_ar as string, (d.category_id as number) ?? null, d.unit as string, d.cost as number, d.price as number, d.stock as number, d.reorder_level as number, id);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(id));
});

app.delete('/api/products/:id', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('UPDATE products SET active=0 WHERE id=?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Product not found' });
  res.json({ ok: true });
});

/* ---------------------------------- stock -------------------------------- */

app.post('/api/stock', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const parsed = z.object({
    product_id: z.number().int().positive(),
    qty: z.number().refine((n) => n !== 0, 'Quantity cannot be zero'),
    kind: z.enum(['in', 'out', 'adjust']),
    note: z.string().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Check the stock fields' });
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(parsed.data.product_id) as { stock: number } | undefined;
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const delta = parsed.data.kind === 'out' ? -Math.abs(parsed.data.qty) : Math.abs(parsed.data.qty);
  const next = round2(p.stock + delta);
  if (next < 0) return res.status(400).json({ error: 'Not enough stock for that adjustment' });
  const tx = db.transaction(() => {
    db.prepare('UPDATE products SET stock=? WHERE id=?').run(next, parsed.data.product_id);
    db.prepare('INSERT INTO stock_movements (product_id, kind, qty, note, user_id) VALUES (?,?,?,?,?)')
      .run(parsed.data.product_id, parsed.data.kind, delta, parsed.data.note ?? null, req.user!.id);
  });
  tx();
  res.json({ ok: true, stock: next });
});

app.get('/api/stock/movements', authenticate, (req, res) => {
  const limit = Math.min(Number(req.query.limit || 50), 200);
  res.json(db.prepare(`SELECT m.*, p.name, p.name_ar, u.name AS user FROM stock_movements m
    LEFT JOIN products p ON p.id=m.product_id LEFT JOIN users u ON u.id=m.user_id
    ORDER BY m.id DESC LIMIT ?`).all(limit));
});

/* ---------------------------------- sales -------------------------------- */

app.get('/api/sales', authenticate, (req, res) => {
  const limit = Math.min(Number(req.query.limit || 50), 200);
  const from = String(req.query.from || '');
  const to = String(req.query.to || '');
  res.json(db.prepare(`SELECT s.*, u.name AS cashier, (SELECT COUNT(*) FROM sale_items WHERE sale_id=s.id) AS items
    FROM sales s LEFT JOIN users u ON u.id=s.user_id
    WHERE (? = '' OR date(s.created_at) >= ?) AND (? = '' OR date(s.created_at) <= ?)
    ORDER BY s.id DESC LIMIT ?`).all(from, from, to, to, limit));
});

app.get('/api/sales/:id', authenticate, (req, res) => {
  const sale = db.prepare('SELECT s.*, u.name AS cashier FROM sales s LEFT JOIN users u ON u.id=s.user_id WHERE s.id=?').get(Number(req.params.id));
  if (!sale) return res.status(404).json({ error: 'Sale not found' });
  const items = db.prepare('SELECT * FROM sale_items WHERE sale_id=?').all(Number(req.params.id));
  res.json({ sale, items });
});

app.post('/api/sales', authenticate, (req, res) => {
  const parsed = z.object({
    items: z.array(z.object({ product_id: z.number().int().positive(), qty: z.number().positive() })).min(1),
    discount: z.number().min(0).default(0),
    payment_method: z.enum(['cash', 'card', 'wallet']).default('cash'),
    paid: z.number().min(0).optional(),
    customer_name: z.string().optional().nullable(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Add at least one item' });

  const taxRate = Number(getSetting('tax_rate', '0'));
  const lines: { product_id: number; name: string; qty: number; unit_price: number; line_total: number }[] = [];
  for (const item of parsed.data.items) {
    const p = db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(item.product_id) as
      | { id: number; name: string; price: number; stock: number }
      | undefined;
    if (!p) return res.status(400).json({ error: 'A product in the cart no longer exists' });
    if (p.stock < item.qty) return res.status(400).json({ error: `Not enough stock for ${p.name}` });
    lines.push({ product_id: p.id, name: p.name, qty: item.qty, unit_price: p.price, line_total: round2(p.price * item.qty) });
  }
  const subtotal = round2(lines.reduce((s, l) => s + l.line_total, 0));
  const discount = round2(Math.min(parsed.data.discount, subtotal));
  const tax = round2(((subtotal - discount) * taxRate) / 100);
  const total = round2(subtotal - discount + tax);
  const paid = parsed.data.paid ?? total;
  if (paid < total) return res.status(400).json({ error: 'Paid amount is less than the total' });

  const tx = db.transaction(() => {
    const receipt = nextReceiptNo();
    const info = db.prepare(`INSERT INTO sales (receipt_no,customer_name,subtotal,discount,tax,total,paid,change_due,payment_method,user_id)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(receipt, parsed.data.customer_name ?? null, subtotal, discount, tax, total, round2(paid), round2(paid - total), parsed.data.payment_method, req.user!.id);
    const saleId = Number(info.lastInsertRowid);
    const insertItem = db.prepare('INSERT INTO sale_items (sale_id,product_id,name,qty,unit_price,line_total) VALUES (?,?,?,?,?,?)');
    const decStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id=?');
    const move = db.prepare('INSERT INTO stock_movements (product_id, kind, qty, note, user_id) VALUES (?,?,?,?,?)');
    for (const l of lines) {
      insertItem.run(saleId, l.product_id, l.name, l.qty, l.unit_price, l.line_total);
      decStock.run(l.qty, l.product_id);
      move.run(l.product_id, 'sale', -l.qty, receipt, req.user!.id);
    }
    return { saleId, receipt };
  });
  const { saleId, receipt } = tx();
  res.status(201).json({ id: saleId, receipt_no: receipt, total, change_due: round2(paid - total) });
});

app.post('/api/sales/:id/refund', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const id = Number(req.params.id);
  const sale = db.prepare('SELECT * FROM sales WHERE id=?').get(id) as { status: string } | undefined;
  if (!sale) return res.status(404).json({ error: 'Sale not found' });
  if (sale.status === 'refunded') return res.status(409).json({ error: 'This sale is already refunded' });
  const items = db.prepare('SELECT * FROM sale_items WHERE sale_id=?').all(id) as { product_id: number; qty: number }[];
  const tx = db.transaction(() => {
    db.prepare("UPDATE sales SET status='refunded' WHERE id=?").run(id);
    for (const it of items) {
      if (!it.product_id) continue;
      db.prepare('UPDATE products SET stock = stock + ? WHERE id=?').run(it.qty, it.product_id);
      db.prepare('INSERT INTO stock_movements (product_id, kind, qty, note, user_id) VALUES (?,?,?,?,?)')
        .run(it.product_id, 'return', it.qty, `Refund #${id}`, req.user!.id);
    }
  });
  tx();
  res.json({ ok: true });
});

/* -------------------------------- suppliers ------------------------------ */

app.get('/api/suppliers', authenticate, (_req, res) => {
  res.json(db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM purchases p WHERE p.supplier_id=s.id) AS purchases,
    (SELECT COALESCE(SUM(total),0) FROM purchases p WHERE p.supplier_id=s.id) AS spend
    FROM suppliers s ORDER BY s.name`).all());
});

app.post('/api/suppliers', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const parsed = z.object({ name: z.string().min(1), contact: z.string().optional(), phone: z.string().optional(), email: z.string().optional(), notes: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Supplier name is required' });
  const d = parsed.data;
  const info = db.prepare('INSERT INTO suppliers (name,contact,phone,email,notes) VALUES (?,?,?,?,?)').run(d.name, d.contact ?? null, d.phone ?? null, d.email ?? null, d.notes ?? null);
  res.status(201).json(db.prepare('SELECT * FROM suppliers WHERE id=?').get(info.lastInsertRowid));
});

/* -------------------------------- purchases ------------------------------ */

app.get('/api/purchases', authenticate, (_req, res) => {
  res.json(db.prepare(`SELECT p.*, s.name AS supplier, (SELECT COUNT(*) FROM purchase_items WHERE purchase_id=p.id) AS lines
    FROM purchases p LEFT JOIN suppliers s ON s.id=p.supplier_id ORDER BY p.id DESC LIMIT 50`).all());
});

app.post('/api/purchases', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const parsed = z.object({
    supplier_id: z.number().int().positive().optional().nullable(),
    invoice_no: z.string().optional(),
    items: z.array(z.object({ product_id: z.number().int().positive(), qty: z.number().positive(), unit_cost: z.number().min(0) })).min(1),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Add at least one line to the purchase' });
  const total = round2(parsed.data.items.reduce((s, i) => s + i.qty * i.unit_cost, 0));
  const tx = db.transaction(() => {
    const info = db.prepare('INSERT INTO purchases (supplier_id, invoice_no, total) VALUES (?,?,?)')
      .run(parsed.data.supplier_id ?? null, parsed.data.invoice_no ?? null, total);
    const pid = Number(info.lastInsertRowid);
    const addItem = db.prepare('INSERT INTO purchase_items (purchase_id,product_id,qty,unit_cost) VALUES (?,?,?,?)');
    const bump = db.prepare('UPDATE products SET stock = stock + ?, cost = ? WHERE id=?');
    const move = db.prepare('INSERT INTO stock_movements (product_id, kind, qty, note, user_id) VALUES (?,?,?,?,?)');
    for (const it of parsed.data.items) {
      addItem.run(pid, it.product_id, it.qty, it.unit_cost);
      bump.run(it.qty, it.unit_cost, it.product_id);
      move.run(it.product_id, 'in', it.qty, `Purchase #${pid}`, req.user!.id);
    }
    return pid;
  });
  res.status(201).json({ id: tx(), total });
});

/* --------------------------------- reports ------------------------------- */

app.get('/api/reports', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const days = Math.min(Number(req.query.days || 14), 90);
  const daily = db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS sales, SUM(total) AS total
    FROM sales WHERE status='completed' AND date(created_at) >= date('now', ?) GROUP BY 1 ORDER BY 1`).all(`-${days} days`);
  const byCategory = db.prepare(`SELECT IFNULL(c.name,'Uncategorised') AS name, SUM(si.line_total) AS total, SUM(si.qty) AS qty
    FROM sale_items si JOIN sales s ON s.id=si.sale_id LEFT JOIN products p ON p.id=si.product_id
    LEFT JOIN categories c ON c.id=p.category_id
    WHERE s.status='completed' AND date(s.created_at) >= date('now', ?) GROUP BY 1 ORDER BY total DESC`).all(`-${days} days`);
  const byPayment = db.prepare(`SELECT payment_method AS name, SUM(total) AS total FROM sales
    WHERE status='completed' AND date(created_at) >= date('now', ?) GROUP BY 1`).all(`-${days} days`);
  const top = db.prepare(`SELECT si.name, SUM(si.qty) AS qty, SUM(si.line_total) AS total FROM sale_items si
    JOIN sales s ON s.id=si.sale_id WHERE s.status='completed' AND date(s.created_at) >= date('now', ?)
    GROUP BY 1 ORDER BY total DESC LIMIT 8`).all(`-${days} days`);
  res.json({ days, daily, byCategory, byPayment, top });
});

/* -------------------------------- settings ------------------------------- */

app.get('/api/settings', authenticate, (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

app.put('/api/settings', authenticate, requireRole('admin', 'manager'), (req, res) => {
  const parsed = z.record(z.string()).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Settings must be text values' });
  const tx = db.transaction(() => { for (const [k, v] of Object.entries(parsed.data)) setSetting(k, v); });
  tx();
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});
