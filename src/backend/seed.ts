import fs from 'node:fs';
import path from 'node:path';
import { db, setSetting } from './db.js';
import { hashPassword } from './auth.js';

fs.mkdirSync(path.join(process.cwd(), 'data'), { recursive: true });

db.exec(`DELETE FROM sale_items; DELETE FROM sales; DELETE FROM stock_movements; DELETE FROM purchase_items;
DELETE FROM purchases; DELETE FROM products; DELETE FROM categories; DELETE FROM suppliers; DELETE FROM users; DELETE FROM settings;
DELETE FROM sqlite_sequence;`);

const users = [
  ['Yasmin Adel', 'admin@sandooq.demo', 'admin1234', 'admin'],
  ['Karim Fouad', 'manager@sandooq.demo', 'manager1234', 'manager'],
  ['Hoda Samir', 'cashier@sandooq.demo', 'cashier1234', 'cashier'],
] as const;
const addUser = db.prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)');
for (const [name, email, pw, role] of users) addUser.run(name, email, hashPassword(pw), role);

const categories = [
  ['Coffee & tea', 'قهوة وشاي'],
  ['Bakery', 'مخبوزات'],
  ['Cold drinks', 'مشروبات باردة'],
  ['Pantry', 'بقالة'],
  ['Cleaning', 'منظفات'],
  ['Snacks', 'سناكس'],
];
const addCat = db.prepare('INSERT INTO categories (name, name_ar, sort) VALUES (?,?,?)');
categories.forEach(([en, ar], i) => addCat.run(en, ar, i));

type Seed = [string, string, number, number, number, number, number, string];
const products: Seed[] = [
  ['Espresso beans 1kg', 'بن إسبريسو ١ كجم', 0, 320, 480, 24, 8, 'bag'],
  ['Turkish coffee 250g', 'قهوة تركي ٢٥٠ جم', 0, 48, 85, 60, 15, 'pack'],
  ['Green tea 100 bags', 'شاي أخضر ١٠٠ كيس', 0, 95, 160, 18, 6, 'box'],
  ['Black tea 250g', 'شاي أسود ٢٥٠ جم', 0, 40, 70, 42, 12, 'pack'],
  ['Croissant butter', 'كرواسون زبدة', 1, 12, 25, 34, 20, 'piece'],
  ['Sourdough loaf', 'خبز ساوردو', 1, 18, 38, 12, 10, 'loaf'],
  ['Cinnamon roll', 'سينامون رول', 1, 10, 24, 26, 12, 'piece'],
  ['Chocolate muffin', 'مافن شوكولاتة', 1, 9, 22, 30, 12, 'piece'],
  ['Cold brew bottle', 'كولد برو زجاجة', 2, 22, 45, 40, 15, 'bottle'],
  ['Orange juice 1L', 'عصير برتقال ١ لتر', 2, 26, 48, 22, 10, 'bottle'],
  ['Sparkling water 500ml', 'مياه فوارة ٥٠٠ مل', 2, 8, 18, 72, 24, 'bottle'],
  ['Oat milk 1L', 'حليب شوفان ١ لتر', 2, 55, 95, 16, 8, 'carton'],
  ['Olive oil 750ml', 'زيت زيتون ٧٥٠ مل', 3, 180, 275, 9, 4, 'bottle'],
  ['Basmati rice 1kg', 'أرز بسمتي ١ كجم', 3, 60, 98, 28, 10, 'bag'],
  ['Sea salt 500g', 'ملح بحري ٥٠٠ جم', 3, 14, 30, 20, 8, 'bag'],
  ['Honey 500g', 'عسل ٥٠٠ جم', 3, 140, 220, 7, 5, 'jar'],
  ['Dish soap 1L', 'سائل أطباق ١ لتر', 4, 32, 58, 24, 10, 'bottle'],
  ['Laundry detergent 3kg', 'منظف غسيل ٣ كجم', 4, 190, 285, 11, 6, 'box'],
  ['Glass cleaner 500ml', 'منظف زجاج ٥٠٠ مل', 4, 26, 48, 15, 8, 'bottle'],
  ['Paper towels 6 pack', 'مناديل مطبخ ٦ لفات', 4, 55, 90, 19, 8, 'pack'],
  ['Dark chocolate 70%', 'شوكولاتة داكنة ٧٠٪', 5, 38, 65, 33, 12, 'bar'],
  ['Mixed nuts 250g', 'مكسرات مشكلة ٢٥٠ جم', 5, 78, 130, 14, 8, 'bag'],
  ['Sea salt chips', 'شيبسي ملح بحري', 5, 12, 25, 48, 20, 'bag'],
  ['Protein bar', 'بروتين بار', 5, 20, 42, 36, 15, 'piece'],
];

const addProduct = db.prepare(`INSERT INTO products (sku,barcode,name,name_ar,category_id,unit,cost,price,stock,reorder_level)
  VALUES (?,?,?,?,?,?,?,?,?,?)`);
products.forEach(([name, nameAr, cat, cost, price, stock, reorder, unit], i) => {
  addProduct.run(`SKU-${1001 + i}`, `20000${1001 + i}`, name, nameAr, cat + 1, unit, cost, price, stock, reorder);
  db.prepare('INSERT INTO stock_movements (product_id, kind, qty, note, user_id) VALUES (?,?,?,?,1)').run(i + 1, 'in', stock, 'Opening stock');
});

const suppliers = [
  ['Delta Roasters', 'Mahmoud Selim', '+20 100 111 2233', 'orders@deltaroasters.example'],
  ['Cairo Bakery Supply', 'Nour Adel', '+20 100 222 3344', 'sales@cairobakery.example'],
  ['Fresh Line Drinks', 'Sara Fathy', '+20 100 333 4455', 'hello@freshline.example'],
  ['Nile Pantry Co.', 'Hassan Kamal', '+20 100 444 5566', 'info@nilepantry.example'],
];
const addSupplier = db.prepare('INSERT INTO suppliers (name,contact,phone,email) VALUES (?,?,?,?)');
suppliers.forEach((s) => addSupplier.run(...s));

const purchase = db.prepare('INSERT INTO purchases (supplier_id, invoice_no, total, created_at) VALUES (?,?,?,?)');
const pItem = db.prepare('INSERT INTO purchase_items (purchase_id, product_id, qty, unit_cost) VALUES (?,?,?,?)');
for (let i = 0; i < 4; i++) {
  const when = new Date(); when.setDate(when.getDate() - (14 - i * 3)); when.setHours(10, 0, 0, 0);
  const lines = [{ p: 1 + i, qty: 10 + i * 2, cost: products[i][3] }, { p: 5 + i, qty: 20, cost: products[4 + i][3] }];
  const total = lines.reduce((s, l) => s + l.qty * l.cost, 0);
  const info = purchase.run((i % 4) + 1, `INV-${2200 + i}`, Math.round(total * 100) / 100, when.toISOString());
  for (const l of lines) pItem.run(info.lastInsertRowid, l.p, l.qty, l.cost);
}

setSetting('shop_name', 'Sandooq Demo Store');
setSetting('shop_name_ar', 'متجر صندوق التجريبي');
setSetting('address', '12 El Horreya Rd, Alexandria');
setSetting('phone', '+20 3 555 0100');
setSetting('tax_rate', '14');
setSetting('currency', 'EGP');
setSetting('receipt_footer', 'Thank you. Exchange within 14 days with the receipt.');
setSetting('low_stock_alerts', '1');

const addSale = db.prepare(`INSERT INTO sales (receipt_no,customer_name,subtotal,discount,tax,total,paid,change_due,payment_method,status,user_id,created_at)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
const addItem = db.prepare('INSERT INTO sale_items (sale_id,product_id,name,qty,unit_price,line_total) VALUES (?,?,?,?,?,?)');
const move = db.prepare('INSERT INTO stock_movements (product_id, kind, qty, note, user_id, created_at) VALUES (?,?,?,?,?,?)');

let receipt = 1001;
const rand = (n: number) => Math.floor(Math.random() * n);
for (let day = 13; day >= 0; day--) {
  const count = 3 + rand(5) + (day < 3 ? 2 : 0);
  for (let s = 0; s < count; s++) {
    const when = new Date();
    when.setDate(when.getDate() - day);
    when.setHours(9 + rand(11), rand(60), rand(60), 0);
    const lineCount = 1 + rand(3);
    const chosen: number[] = [];
    while (chosen.length < lineCount) { const id = 1 + rand(products.length); if (!chosen.includes(id)) chosen.push(id); }
    const lines = chosen.map((id) => {
      const qty = 1 + rand(3);
      const price = products[id - 1][4];
      return { id, qty, price, total: Math.round(price * qty * 100) / 100 };
    });
    const subtotal = Math.round(lines.reduce((a, l) => a + l.total, 0) * 100) / 100;
    const discount = rand(4) === 0 ? 10 : 0;
    const tax = Math.round((subtotal - discount) * 0.14 * 100) / 100;
    const total = Math.round((subtotal - discount + tax) * 100) / 100;
    const method = ['cash', 'card', 'wallet'][rand(3)];
    const info = addSale.run(`R-${receipt++}`, rand(3) === 0 ? null : ['Walk-in', 'Mona Sabry', 'Omar Helmy', 'Dina Roshdy'][rand(4)],
      subtotal, discount, tax, total, total, 0, method, 'completed', 1 + rand(3), when.toISOString());
    for (const l of lines) {
      addItem.run(info.lastInsertRowid, l.id, products[l.id - 1][0], l.qty, l.price, l.total);
      move.run(l.id, 'sale', -l.qty, `R-${receipt - 1}`, 1, when.toISOString());
    }
  }
}

db.prepare('UPDATE products SET stock = 2 WHERE id IN (13,16)').run();
db.prepare('UPDATE products SET stock = 5 WHERE id = 6').run();
db.prepare('UPDATE products SET stock = 0 WHERE id = 12').run();

console.log('Seeded', {
  users: (db.prepare('SELECT COUNT(*) c FROM users').get() as { c: number }).c,
  products: (db.prepare('SELECT COUNT(*) c FROM products').get() as { c: number }).c,
  sales: (db.prepare('SELECT COUNT(*) c FROM sales').get() as { c: number }).c,
});
