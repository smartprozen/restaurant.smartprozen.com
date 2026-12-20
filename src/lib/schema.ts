import type Database from 'better-sqlite3';
import { DEFAULT_SETTINGS, SEED_CATEGORIES, SEED_ITEMS } from './seed';
import { slugify } from './format';

export const PLAN_SEED: Array<{ code: string; name: string; priceMonthly: number; features: string[] }> = [
  { code: 'basic', name: 'Basic', priceMonthly: 1999, features: ['storefront', 'orders', 'menu'] },
  {
    code: 'pro',
    name: 'Pro',
    priceMonthly: 3999,
    features: [
      'storefront', 'orders', 'menu', 'pos', 'kds', 'tables', 'reservations', 'dispatch',
      'inventory', 'suppliers', 'purchases', 'expenses', 'customers', 'reports',
    ],
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    priceMonthly: 7999,
    features: [
      'storefront', 'orders', 'menu', 'pos', 'kds', 'tables', 'reservations', 'dispatch',
      'inventory', 'suppliers', 'purchases', 'expenses', 'customers', 'reports',
      'employees', 'payroll', 'finance', 'multi_branch', 'ai_copilot',
    ],
  },
];

export const CHART_OF_ACCOUNTS: Array<{ code: string; name: string; type: string }> = [
  { code: '1000', name: 'Cash on Hand', type: 'asset' },
  { code: '1010', name: 'Bank Account', type: 'asset' },
  { code: '1200', name: 'Accounts Receivable', type: 'asset' },
  { code: '2000', name: 'Accounts Payable', type: 'liability' },
  { code: '3000', name: 'Owner Equity', type: 'equity' },
  { code: '4000', name: 'Sales Revenue', type: 'income' },
  { code: '5000', name: 'Food Cost', type: 'expense' },
  { code: '5100', name: 'Operating Expenses', type: 'expense' },
  { code: '5200', name: 'Salaries and Payroll', type: 'expense' },
];

function hasColumn(database: Database.Database, table: string, column: string): boolean {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return columns.some((c) => c.name === column);
}

function tableExists(database: Database.Database, table: string): boolean {
  return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));
}

function addColumn(database: Database.Database, table: string, ddl: string): void {
  const column = ddl.split(/\s+/)[0].replace(/"/g, '');
  if (tableExists(database, table) && !hasColumn(database, table, column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

export function ensurePlatformTables(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      price_monthly REAL NOT NULL DEFAULT 0,
      features TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tenants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      custom_domain TEXT NOT NULL DEFAULT '',
      plan_id INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      billing_cycle TEXT NOT NULL DEFAULT 'monthly',
      trial_ends_at TEXT NOT NULL DEFAULT '',
      grace_ends_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      code TEXT NOT NULL,
      address TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      is_default INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      UNIQUE(tenant_id, code)
    );

    CREATE TABLE IF NOT EXISTS dining_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL DEFAULT 1,
      branch_id INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      zone TEXT NOT NULL DEFAULT 'Main Hall',
      seats INTEGER NOT NULL DEFAULT 4,
      status TEXT NOT NULL DEFAULT 'free',
      qr_token TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL DEFAULT 1,
      branch_id INTEGER NOT NULL DEFAULT 1,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      party_size INTEGER NOT NULL DEFAULT 2,
      reserved_at TEXT NOT NULL,
      table_id INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      deposit REAL NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL DEFAULT 1,
      branch_id INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'staff',
      salary REAL NOT NULL DEFAULT 0,
      shift TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payroll_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL DEFAULT 1,
      branch_id INTEGER NOT NULL DEFAULT 1,
      employee_id INTEGER NOT NULL,
      period TEXT NOT NULL,
      basic REAL NOT NULL DEFAULT 0,
      tips REAL NOT NULL DEFAULT 0,
      advances REAL NOT NULL DEFAULT 0,
      deductions REAL NOT NULL DEFAULT 0,
      net REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ledger_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL DEFAULT 1,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'expense',
      created_at TEXT NOT NULL,
      UNIQUE(tenant_id, code)
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL DEFAULT 1,
      branch_id INTEGER NOT NULL DEFAULT 1,
      entry_no TEXT NOT NULL DEFAULT '',
      entry_date TEXT NOT NULL,
      memo TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'manual',
      source_id TEXT NOT NULL DEFAULT '',
      idempotency_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(tenant_id, idempotency_key)
    );

    CREATE TABLE IF NOT EXISTS journal_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      journal_id INTEGER NOT NULL,
      account_id INTEGER NOT NULL,
      debit REAL NOT NULL DEFAULT 0,
      credit REAL NOT NULL DEFAULT 0
    );
  `);
}

function migrateLegacy(database: Database.Database): void {
  database.pragma('foreign_keys = OFF');
  const run = database.transaction(() => {
    addColumn(database, 'admins', 'tenant_id INTEGER NOT NULL DEFAULT 1');
    addColumn(database, 'admins', "role TEXT NOT NULL DEFAULT 'owner'");
    addColumn(database, 'admins', 'is_superadmin INTEGER NOT NULL DEFAULT 0');

    // settings: composite primary key (tenant_id, key)
    database.exec(`
      CREATE TABLE settings_v2 (
        tenant_id INTEGER NOT NULL DEFAULT 1,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        PRIMARY KEY (tenant_id, key)
      );
      INSERT INTO settings_v2 (tenant_id, key, value) SELECT 1, key, value FROM settings;
      DROP TABLE settings;
      ALTER TABLE settings_v2 RENAME TO settings;
    `);

    database.exec(`
      CREATE TABLE categories_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL DEFAULT 1,
        branch_id INTEGER NOT NULL DEFAULT 1,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT '🍽️',
        description TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1,
        UNIQUE(tenant_id, slug)
      );
      INSERT INTO categories_v2 (id, tenant_id, branch_id, name, slug, icon, description, sort_order, active)
        SELECT id, 1, 1, name, slug, icon, description, sort_order, active FROM categories;
      DROP TABLE categories;
      ALTER TABLE categories_v2 RENAME TO categories;
    `);

    database.exec(`
      CREATE TABLE menu_items_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL DEFAULT 1,
        branch_id INTEGER NOT NULL DEFAULT 1,
        category_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        price REAL NOT NULL DEFAULT 0,
        cost_price REAL NOT NULL DEFAULT 0,
        image TEXT NOT NULL DEFAULT '🍽️',
        badge TEXT NOT NULL DEFAULT '',
        is_veg INTEGER NOT NULL DEFAULT 0,
        available INTEGER NOT NULL DEFAULT 1,
        featured INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        modifiers TEXT NOT NULL DEFAULT '[]',
        is_combo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(tenant_id, slug)
      );
      INSERT INTO menu_items_v2
        (id, tenant_id, branch_id, category_id, name, slug, description, price, cost_price, image, badge, is_veg, available, featured, sort_order, created_at, updated_at)
        SELECT id, 1, 1, category_id, name, slug, description, price, cost_price, image, badge, is_veg, available, featured, sort_order, created_at, updated_at FROM menu_items;
      DROP TABLE menu_items;
      ALTER TABLE menu_items_v2 RENAME TO menu_items;
    `);

    database.exec(`
      CREATE TABLE orders_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id INTEGER NOT NULL DEFAULT 1,
        branch_id INTEGER NOT NULL DEFAULT 1,
        order_number TEXT NOT NULL,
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
        channel TEXT NOT NULL DEFAULT 'online',
        table_id INTEGER NOT NULL DEFAULT 0,
        payment_status TEXT NOT NULL DEFAULT 'unpaid',
        idempotency_key TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(tenant_id, order_number)
      );
      INSERT INTO orders_v2
        (id, tenant_id, branch_id, order_number, customer_name, customer_phone, order_type, address, table_number, note, payment_method, payment_ref, subtotal, delivery_fee, total, status, created_at, updated_at)
        SELECT id, 1, 1, order_number, customer_name, customer_phone, order_type, address, table_number, note, payment_method, payment_ref, subtotal, delivery_fee, total, status, created_at, updated_at FROM orders;
      DROP TABLE orders;
      ALTER TABLE orders_v2 RENAME TO orders;
    `);

    for (const table of ['order_items', 'inventory_items', 'inventory_transactions', 'suppliers', 'purchases', 'expenses']) {
      addColumn(database, table, 'tenant_id INTEGER NOT NULL DEFAULT 1');
      addColumn(database, table, 'branch_id INTEGER NOT NULL DEFAULT 1');
    }
  });
  run();
  database.pragma('foreign_keys = ON');
}

export function ensureIndexes(database: Database.Database): void {
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_orders_tenant_created ON orders(tenant_id, branch_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_tenant_status ON orders(tenant_id, status);
    CREATE INDEX IF NOT EXISTS idx_order_items_tenant_order ON order_items(tenant_id, order_id);
    CREATE INDEX IF NOT EXISTS idx_categories_tenant ON categories(tenant_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_menu_items_tenant ON menu_items(tenant_id, category_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_tenant ON inventory_items(tenant_id, branch_id);
    CREATE INDEX IF NOT EXISTS idx_inv_tx_tenant ON inventory_transactions(tenant_id, item_id);
    CREATE INDEX IF NOT EXISTS idx_suppliers_tenant ON suppliers(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_purchases_tenant ON purchases(tenant_id, branch_id, purchase_date);
    CREATE INDEX IF NOT EXISTS idx_expenses_tenant ON expenses(tenant_id, branch_id, expense_date);
    CREATE INDEX IF NOT EXISTS idx_branches_tenant ON branches(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_tables_tenant ON dining_tables(tenant_id, branch_id);
    CREATE INDEX IF NOT EXISTS idx_reservations_tenant ON reservations(tenant_id, branch_id, reserved_at);
    CREATE INDEX IF NOT EXISTS idx_employees_tenant ON employees(tenant_id, branch_id);
    CREATE INDEX IF NOT EXISTS idx_payroll_tenant ON payroll_items(tenant_id, branch_id, period);
    CREATE INDEX IF NOT EXISTS idx_journals_tenant ON journal_entries(tenant_id, branch_id, entry_date);
    CREATE INDEX IF NOT EXISTS idx_journal_lines_journal ON journal_lines(journal_id);
  `);
}

export function migrate(database: Database.Database): void {
  ensurePlatformTables(database);
  if (!hasColumn(database, 'categories', 'tenant_id')) migrateLegacy(database);
  ensureIndexes(database);
}

export function seedLedgerAccounts(database: Database.Database, tenantId: number): void {
  const count = database.prepare('SELECT COUNT(*) AS count FROM ledger_accounts WHERE tenant_id = ?').get(tenantId) as { count: number };
  if (count.count > 0) return;
  const insert = database.prepare('INSERT OR IGNORE INTO ledger_accounts (tenant_id, code, name, type, created_at) VALUES (?, ?, ?, ?, ?)');
  const stamp = new Date().toISOString();
  for (const account of CHART_OF_ACCOUNTS) insert.run(tenantId, account.code, account.name, account.type, stamp);
}

export function seedTenantSettings(database: Database.Database, tenantId: number, overrides: Record<string, string> = {}): void {
  const insert = database.prepare('INSERT OR IGNORE INTO settings (tenant_id, key, value) VALUES (?, ?, ?)');
  for (const [key, value] of Object.entries({ ...DEFAULT_SETTINGS, ...overrides })) {
    insert.run(tenantId, key, value);
  }
}

export function seedPlatform(database: Database.Database): void {
  const stamp = new Date().toISOString();
  const insertPlan = database.prepare(
    'INSERT INTO plans (code, name, price_monthly, features, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(code) DO UPDATE SET name = excluded.name, price_monthly = excluded.price_monthly'
  );
  for (const plan of PLAN_SEED) insertPlan.run(plan.code, plan.name, plan.priceMonthly, JSON.stringify(plan.features), stamp);

  const enterprise = database.prepare("SELECT id FROM plans WHERE code = 'enterprise'").get() as { id: number };
  database
    .prepare(
      `INSERT OR IGNORE INTO tenants (id, slug, name, custom_domain, plan_id, status, billing_cycle, created_at, updated_at)
       VALUES (1, 'smartprozen', 'SmartProZen Kitchen', 'restaurant.smartprozen.com', ?, 'active', 'monthly', ?, ?)`
    )
    .run(enterprise.id, stamp, stamp);

  const branchCount = database.prepare('SELECT COUNT(*) AS count FROM branches WHERE tenant_id = 1').get() as { count: number };
  if (branchCount.count === 0) {
    database
      .prepare(
        `INSERT INTO branches (tenant_id, name, code, address, phone, is_default, active, created_at)
         VALUES (1, 'Main Kitchen', 'MAIN', 'House 12, Road 2, Khulshi, Chattogram', '+880 1700 000 000', 1, 1, ?)`
      )
      .run(stamp);
  }

  database.prepare("UPDATE admins SET is_superadmin = 1, role = 'owner', tenant_id = 1 WHERE lower(email) = 'smartprozen@gmail.com'").run();
  database.prepare('UPDATE admins SET tenant_id = 1 WHERE tenant_id IS NULL OR tenant_id = 0').run();

  seedTenantSettings(database, 1);
  seedLedgerAccounts(database, 1);
}

export type ProvisionInput = {
  slug: string;
  name: string;
  planCode: string;
  customDomain?: string;
  ownerName: string;
  ownerEmail: string;
  ownerPasswordHash: string;
  sampleMenu?: boolean;
};

export function provisionTenant(database: Database.Database, input: ProvisionInput): { tenantId: number; branchId: number } {
  const stamp = new Date().toISOString();
  const plan = database.prepare('SELECT id FROM plans WHERE code = ?').get(input.planCode) as { id: number } | undefined;
  if (!plan) throw new Error('Plan not found');
  const slug = slugify(input.slug);
  if (!slug) throw new Error('Slug is required');
  const existing = database.prepare('SELECT id FROM tenants WHERE slug = ? OR (custom_domain <> \'\' AND custom_domain = ?)').get(slug, (input.customDomain || '').toLowerCase());
  if (existing) throw new Error('Tenant slug or domain already exists');

  const run = database.transaction(() => {
    const trialEnds = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const tenantResult = database
      .prepare(
        `INSERT INTO tenants (slug, name, custom_domain, plan_id, status, billing_cycle, trial_ends_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'trial', 'monthly', ?, ?, ?)`
      )
      .run(slug, input.name, (input.customDomain || '').toLowerCase(), plan.id, trialEnds, stamp, stamp);
    const tenantId = Number(tenantResult.lastInsertRowid);

    const branchResult = database
      .prepare(
        `INSERT INTO branches (tenant_id, name, code, address, phone, is_default, active, created_at)
         VALUES (?, ?, 'MAIN', '', '', 1, 1, ?)`
      )
      .run(tenantId, `${input.name} Main`, stamp);
    const branchId = Number(branchResult.lastInsertRowid);

    seedTenantSettings(database, tenantId, {
      restaurant_name: input.name,
      announcement: `Welcome to ${input.name}`,
      phone: '',
      email: input.ownerEmail,
      address: '',
    });
    seedLedgerAccounts(database, tenantId);

    database
      .prepare(
        `INSERT INTO admins (email, name, password_hash, created_at, updated_at, tenant_id, role, is_superadmin)
         VALUES (?, ?, ?, ?, ?, ?, 'owner', 0)`
      )
      .run(input.ownerEmail.toLowerCase(), input.ownerName, input.ownerPasswordHash, stamp, stamp, tenantId);

    if (input.sampleMenu !== false) {
      const insertCategory = database.prepare(
        'INSERT INTO categories (tenant_id, branch_id, name, slug, icon, description, sort_order, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
      );
      const catIds = new Map<string, number>();
      for (const category of SEED_CATEGORIES) {
        const catSlug = slugify(category.name);
        const res = insertCategory.run(tenantId, branchId, category.name, catSlug, category.icon, category.description, category.sortOrder);
        catIds.set(catSlug, Number(res.lastInsertRowid));
      }
      const insertItem = database.prepare(
        `INSERT INTO menu_items
          (tenant_id, branch_id, category_id, name, slug, description, price, cost_price, image, badge, is_veg, available, featured, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
      );
      for (const item of SEED_ITEMS.slice(0, 8)) {
        const catId = catIds.get(item.category);
        if (!catId) continue;
        insertItem.run(tenantId, branchId, catId, item.name, slugify(item.name), item.description, item.price, item.costPrice, item.image, item.badge, item.isVeg ? 1 : 0, item.featured ? 1 : 0, item.sortOrder, stamp, stamp);
      }
    }
    return { tenantId, branchId };
  });
  return run();
}
