import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SETTINGS, SEED_CATEGORIES, SEED_INVENTORY, SEED_ITEMS, SEED_SUPPLIERS } from './seed';
import { slugify } from './format';
import { migrate, seedPlatform } from './schema';

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'restaurant.db');

const globalForDb = globalThis as unknown as { restaurantDb?: Database.Database };

function now(): string {
  return new Date().toISOString();
}

function createDb(): Database.Database {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const database = new Database(DB_PATH);
  database.pragma('journal_mode = WAL');
  database.pragma('foreign_keys = ON');

  database.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      icon TEXT NOT NULL DEFAULT '\ud83c\udf7d\ufe0f',
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL DEFAULT 0,
      cost_price REAL NOT NULL DEFAULT 0,
      image TEXT NOT NULL DEFAULT '\ud83c\udf7d\ufe0f',
      badge TEXT NOT NULL DEFAULT '',
      is_veg INTEGER NOT NULL DEFAULT 0,
      available INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      order_type TEXT NOT NULL DEFAULT 'delivery',
      address TEXT NOT NULL DEFAULT '',
      table_number TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'cash',
      payment_ref TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL DEFAULT 0,
      delivery_fee REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_item_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      image TEXT NOT NULL DEFAULT '',
      unit_price REAL NOT NULL DEFAULT 0,
      cost_price REAL NOT NULL DEFAULT 0,
      quantity INTEGER NOT NULL DEFAULT 1,
      line_total REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'pcs',
      stock_qty REAL NOT NULL DEFAULT 0,
      reorder_level REAL NOT NULL DEFAULT 0,
      unit_cost REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
      change_qty REAL NOT NULL,
      type TEXT NOT NULL DEFAULT 'adjustment',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_person TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER NOT NULL DEFAULT 0,
      inventory_item_id INTEGER NOT NULL DEFAULT 0,
      quantity REAL NOT NULL DEFAULT 0,
      unit_cost REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      paid INTEGER NOT NULL DEFAULT 0,
      purchase_date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL DEFAULT 'General',
      description TEXT NOT NULL DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      expense_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
  `);

  migrate(database);
  seed(database);
  seedPlatform(database);
  return database;
}

function makeOrderNumber(database: Database.Database, date: Date, tenantId = 1): string {
  const stamp = date.toISOString().slice(2, 10).replace(/-/g, '');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = '';
    for (let i = 0; i < 4; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    const candidate = `SP-${stamp}-${code}`;
    const exists = database.prepare('SELECT 1 FROM orders WHERE tenant_id = ? AND order_number = ?').get(tenantId, candidate);
    if (!exists) return candidate;
  }
  return `SP-${stamp}-${Date.now().toString().slice(-5)}`;
}

function seed(database: Database.Database) {
  const stamp = now();

  const adminCount = database.prepare('SELECT COUNT(*) AS count FROM admins').get() as { count: number };
  if (adminCount.count === 0) {
    database
      .prepare('INSERT INTO admins (email, name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(
        'smartprozen@gmail.com',
        'Mohammed Shohel',
        'd14e5e1ca8ed29248cd94109e737d439:7ebe00d34ae6518b811ca79f56d041a55b58cfda3bad1294ba82fc516072d95ca700b41a25706ac4143cf7883a417371fde66369cb44956fa03afc0fac6c8660',
        stamp,
        stamp
      );
  }

  const insertSetting = database.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  const insertSettings = database.transaction(() => {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) insertSetting.run(key, value);
  });
  insertSettings();

  const categoryCount = database.prepare('SELECT COUNT(*) AS count FROM categories').get() as { count: number };
  if (categoryCount.count === 0) {
    const insertCategory = database.prepare(
      'INSERT INTO categories (name, slug, icon, description, sort_order, active) VALUES (?, ?, ?, ?, ?, 1)'
    );
    const insertAll = database.transaction(() => {
      for (const category of SEED_CATEGORIES) {
        insertCategory.run(category.name, slugify(category.name), category.icon, category.description, category.sortOrder);
      }
    });
    insertAll();
  }

  const itemCount = database.prepare('SELECT COUNT(*) AS count FROM menu_items').get() as { count: number };
  if (itemCount.count === 0) {
    const categories = database.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>;
    const categoryMap = new Map(categories.map((row) => [row.slug, row.id]));
    const insertItem = database.prepare(`
      INSERT INTO menu_items
        (category_id, name, slug, description, price, cost_price, image, badge, is_veg, available, featured, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    `);
    const insertAll = database.transaction(() => {
      for (const item of SEED_ITEMS) {
        const categoryId = categoryMap.get(item.category);
        if (!categoryId) continue;
        insertItem.run(
          categoryId,
          item.name,
          slugify(item.name),
          item.description,
          item.price,
          item.costPrice,
          item.image,
          item.badge,
          item.isVeg ? 1 : 0,
          item.featured ? 1 : 0,
          item.sortOrder,
          stamp,
          stamp
        );
      }
    });
    insertAll();
  }

  const inventoryCount = database.prepare('SELECT COUNT(*) AS count FROM inventory_items').get() as { count: number };
  if (inventoryCount.count === 0) {
    const insertInventory = database.prepare(
      'INSERT INTO inventory_items (name, unit, stock_qty, reorder_level, unit_cost, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insertAll = database.transaction(() => {
      for (const item of SEED_INVENTORY) {
        insertInventory.run(item.name, item.unit, item.stockQty, item.reorderLevel, item.unitCost, stamp);
      }
    });
    insertAll();
  }

  const supplierCount = database.prepare('SELECT COUNT(*) AS count FROM suppliers').get() as { count: number };
  if (supplierCount.count === 0) {
    const insertSupplier = database.prepare(
      'INSERT INTO suppliers (name, contact_person, phone, email, address, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const insertAll = database.transaction(() => {
      for (const supplier of SEED_SUPPLIERS) {
        insertSupplier.run(
          supplier.name,
          supplier.contactPerson,
          supplier.phone,
          supplier.email,
          supplier.address,
          supplier.notes,
          stamp
        );
      }
    });
    insertAll();
  }

  const orderCount = database.prepare('SELECT COUNT(*) AS count FROM orders').get() as { count: number };
  if (orderCount.count === 0) {
    const items = database.prepare('SELECT id, name, price, cost_price, image FROM menu_items').all() as Array<{
      id: number;
      name: string;
      price: number;
      cost_price: number;
      image: string;
    }>;
    const itemMap = new Map(items.map((row) => [row.name, row]));

    const fee = Number(DEFAULT_SETTINGS.delivery_fee) || 0;
    const freeOver = Number(DEFAULT_SETTINGS.free_delivery_over) || 0;

    type DemoOrder = {
      daysAgo: number;
      minutesAgo?: number;
      hour?: number;
      minute?: number;
      name: string;
      phone: string;
      type: 'delivery' | 'pickup' | 'dine_in';
      address?: string;
      tableNumber?: string;
      payment?: string;
      paymentRef?: string;
      status: string;
      items: Array<[string, number]>;
    };

    const demoOrders: DemoOrder[] = [
      {
        daysAgo: 6,
        hour: 13,
        minute: 25,
        name: 'Rahim Uddin',
        phone: '+8801711000001',
        type: 'delivery',
        address: 'House 4, Road 1, Halishahar, Chattogram',
        status: 'completed',
        items: [
          ['Classic Beef Burger', 2],
          ['Fresh Mango Lassi', 2],
        ],
      },
      {
        daysAgo: 5,
        hour: 20,
        minute: 5,
        name: 'Sadia Afrin',
        phone: '+8801711000002',
        type: 'delivery',
        address: 'Flat 5B, Sugandha Residential, Chattogram',
        payment: 'bkash',
        paymentRef: 'TRX8821',
        status: 'completed',
        items: [
          ['Chicken Dum Biryani', 1],
          ['Beef Kacchi Biryani', 1],
          ['Firni', 2],
        ],
      },
      {
        daysAgo: 4,
        hour: 12,
        minute: 40,
        name: 'Tanvir Hasan',
        phone: '+8801711000003',
        type: 'pickup',
        status: 'completed',
        items: [
          ['Pepperoni Pizza', 1],
          ['Chilli Garlic Prawns', 1],
          ['Iced Lemon Tea', 2],
        ],
      },
      {
        daysAgo: 3,
        hour: 19,
        minute: 15,
        name: 'Nusrat Jahan',
        phone: '+8801711000004',
        type: 'dine_in',
        tableNumber: 'T-04',
        status: 'completed',
        items: [
          ['Mixed Grill Platter', 1],
          ['Chicken Tikka (6 pcs)', 1],
          ['Cold Coffee', 2],
        ],
      },
      {
        daysAgo: 2,
        hour: 14,
        minute: 10,
        name: 'Arif Chowdhury',
        phone: '+8801711000005',
        type: 'delivery',
        address: 'House 22, Road 7, Khulshi, Chattogram',
        status: 'completed',
        items: [
          ['Crispy Chicken Burger', 2],
          ['Loaded Nachos', 1],
          ['Mineral Water (500ml)', 2],
        ],
      },
      {
        daysAgo: 1,
        hour: 21,
        minute: 30,
        name: 'Farzana Akter',
        phone: '+8801711000006',
        type: 'delivery',
        address: 'Road 3, Chandgaon R/A, Chattogram',
        payment: 'nagad',
        paymentRef: 'NGD4410',
        status: 'completed',
        items: [
          ['BBQ Chicken Pizza', 1],
          ['Molten Chocolate Cake', 2],
        ],
      },
      {
        daysAgo: 1,
        hour: 13,
        minute: 20,
        name: 'Imran Khan',
        phone: '+8801711000007',
        type: 'pickup',
        status: 'completed',
        items: [
          ['Beef Seekh Kabab', 2],
          ['Vegetable Pulao', 1],
        ],
      },
      {
        daysAgo: 0,
        minutesAgo: 95,
        name: 'Mehedi Hasan',
        phone: '+8801711000008',
        type: 'delivery',
        address: 'House 9, Road 5, Nasirabad, Chattogram',
        payment: 'bkash',
        paymentRef: 'TRX9021',
        status: 'preparing',
        items: [
          ['Beef Kacchi Biryani', 2],
          ['Cold Coffee', 2],
        ],
      },
      {
        daysAgo: 0,
        minutesAgo: 40,
        name: 'Sohana Karim',
        phone: '+8801711000009',
        type: 'delivery',
        address: 'Flat 3A, Green Valley, Chattogram',
        status: 'pending',
        items: [
          ['Margherita Pizza', 1],
          ['Chicken Samosa (2 pcs)', 2],
        ],
      },
      {
        daysAgo: 0,
        minutesAgo: 18,
        name: 'Jubayer Alam',
        phone: '+8801711000010',
        type: 'pickup',
        payment: 'cash',
        status: 'ready',
        items: [
          ['Spicy Zinger Burger', 2],
          ['Iced Lemon Tea', 2],
        ],
      },
    ];

    const insertOrder = database.prepare(`
      INSERT INTO orders
        (order_number, customer_name, customer_phone, order_type, address, table_number, note, payment_method, payment_ref, subtotal, delivery_fee, total, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertItem = database.prepare(`
      INSERT INTO order_items (order_id, menu_item_id, name, image, unit_price, cost_price, quantity, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAll = database.transaction(() => {
      for (const demo of demoOrders) {
        const created = new Date();
        if (demo.daysAgo > 0) {
          created.setDate(created.getDate() - demo.daysAgo);
          created.setHours(demo.hour ?? 12, demo.minute ?? 0, 0, 0);
        } else {
          created.setTime(Date.now() - (demo.minutesAgo ?? 30) * 60 * 1000);
        }
        const createdAt = created.toISOString();

        let subtotal = 0;
        for (const [itemName, qty] of demo.items) {
          const menuItem = itemMap.get(itemName);
          if (menuItem) subtotal += menuItem.price * qty;
        }
        const deliveryFee = demo.type === 'delivery' && (freeOver <= 0 || subtotal < freeOver) ? fee : 0;
        const total = subtotal + deliveryFee;
        const updatedAt = new Date(created.getTime() + 25 * 60 * 1000).toISOString();

        const result = insertOrder.run(
          makeOrderNumber(database, created),
          demo.name,
          demo.phone,
          demo.type,
          demo.address ?? '',
          demo.tableNumber ?? '',
          '',
          demo.payment ?? 'cash',
          demo.paymentRef ?? '',
          subtotal,
          deliveryFee,
          total,
          demo.status,
          createdAt,
          updatedAt
        );
        const orderId = Number(result.lastInsertRowid);
        for (const [itemName, qty] of demo.items) {
          const menuItem = itemMap.get(itemName);
          if (!menuItem) continue;
          insertItem.run(orderId, menuItem.id, menuItem.name, menuItem.image, menuItem.price, menuItem.cost_price, qty, menuItem.price * qty);
        }
      }
    });
    insertAll();
  }
}

export const db: Database.Database = globalForDb.restaurantDb ?? createDb();

if (process.env.NODE_ENV !== 'production') globalForDb.restaurantDb = db;

export { makeOrderNumber };
