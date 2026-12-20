import { db } from './db';
import { DEFAULT_SETTINGS } from './seed';
import type {
  Branch,
  Category,
  DiningTable,
  Employee,
  Expense,
  InventoryItem,
  InventoryTransaction,
  JournalEntry,
  LedgerAccount,
  MenuItem,
  Order,
  OrderItem,
  PayrollItem,
  Purchase,
  Reservation,
  Supplier,
  TenantInfo,
} from './types';

function mapCategory(row: Record<string, unknown>): Category {
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    icon: String(row.icon),
    description: String(row.description),
    sortOrder: Number(row.sort_order),
    active: Boolean(row.active),
  };
}

function mapMenuItem(row: Record<string, unknown>): MenuItem {
  return {
    id: Number(row.id),
    categoryId: Number(row.category_id),
    categoryName: String(row.category_name ?? ''),
    categorySlug: String(row.category_slug ?? ''),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description),
    price: Number(row.price),
    costPrice: Number(row.cost_price),
    image: String(row.image),
    badge: String(row.badge),
    isVeg: Boolean(row.is_veg),
    available: Boolean(row.available),
    featured: Boolean(row.featured),
    sortOrder: Number(row.sort_order),
  };
}

function mapOrder(row: Record<string, unknown>): Order {
  return {
    id: Number(row.id),
    orderNumber: String(row.order_number),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    orderType: String(row.order_type) as Order['orderType'],
    address: String(row.address),
    tableNumber: String(row.table_number),
    note: String(row.note),
    paymentMethod: String(row.payment_method),
    paymentRef: String(row.payment_ref),
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    total: Number(row.total),
    status: String(row.status) as Order['status'],
    channel: String(row.channel ?? 'online'),
    paymentStatus: String(row.payment_status ?? 'unpaid'),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapOrderItem(row: Record<string, unknown>): OrderItem {
  return {
    id: Number(row.id),
    orderId: Number(row.order_id),
    menuItemId: Number(row.menu_item_id),
    name: String(row.name),
    image: String(row.image),
    unitPrice: Number(row.unit_price),
    costPrice: Number(row.cost_price),
    quantity: Number(row.quantity),
    lineTotal: Number(row.line_total),
  };
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export function getSettings(tenantId = 1): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings WHERE tenant_id = ?').all(tenantId) as Array<{
    key: string;
    value: string;
  }>;
  const settings: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const row of rows) settings[row.key] = row.value;
  return settings;
}

export function getSetting(key: string, tenantId = 1): string {
  const row = db.prepare('SELECT value FROM settings WHERE tenant_id = ? AND key = ?').get(tenantId, key) as
    | { value: string }
    | undefined;
  return row?.value ?? DEFAULT_SETTINGS[key] ?? '';
}

export function isOnlineOrderingOn(settings = getSettings()): boolean {
  return settings.online_ordering !== '0' && settings.is_open !== '0';
}

export function saveSetting(tenantId: number, key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (tenant_id, key, value) VALUES (?, ?, ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value'
  ).run(tenantId, key, value);
}

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */

export function getCategories(tenantId: number, activeOnly = false): Category[] {
  const where = activeOnly ? 'AND active = 1' : '';
  const rows = db
    .prepare(`SELECT * FROM categories WHERE tenant_id = ? ${where} ORDER BY sort_order, id`)
    .all(tenantId) as Record<string, unknown>[];
  return rows.map(mapCategory);
}

export function getMenuItems(
  tenantId: number,
  options: { activeOnly?: boolean; limit?: number } = {}
): MenuItem[] {
  const where = options.activeOnly ? 'AND m.available = 1 AND c.active = 1' : '';
  const limit = options.limit ? `LIMIT ${Math.max(1, Math.trunc(options.limit))}` : '';
  const rows = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m
       JOIN categories c ON c.id = m.category_id AND c.tenant_id = m.tenant_id
       WHERE m.tenant_id = ? ${where}
       ORDER BY c.sort_order, m.sort_order, m.id ${limit}`
    )
    .all(tenantId) as Record<string, unknown>[];
  return rows.map(mapMenuItem);
}

export function getFeaturedItems(tenantId: number, limit = 6): MenuItem[] {
  const rows = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m
       JOIN categories c ON c.id = m.category_id AND c.tenant_id = m.tenant_id
       WHERE m.tenant_id = ? AND m.featured = 1 AND m.available = 1 AND c.active = 1
       ORDER BY c.sort_order, m.sort_order
       LIMIT ?`
    )
    .all(tenantId, limit) as Record<string, unknown>[];
  return rows.map(mapMenuItem);
}

export function getMenuItemById(tenantId: number, id: number): MenuItem | null {
  const row = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id AND c.tenant_id = m.tenant_id
       WHERE m.tenant_id = ? AND m.id = ?`
    )
    .get(tenantId, id) as Record<string, unknown> | undefined;
  return row ? mapMenuItem(row) : null;
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export function getOrderByNumber(tenantId: number, orderNumber: string): Order | null {
  const row = db
    .prepare('SELECT * FROM orders WHERE tenant_id = ? AND order_number = ?')
    .get(tenantId, orderNumber.trim().toUpperCase()) as Record<string, unknown> | undefined;
  return row ? mapOrder(row) : null;
}

export function getOrderById(tenantId: number, id: number): Order | null {
  const row = db.prepare('SELECT * FROM orders WHERE tenant_id = ? AND id = ?').get(tenantId, id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapOrder(row) : null;
}

export function getOrderItems(tenantId: number, orderId: number): OrderItem[] {
  const rows = db
    .prepare('SELECT * FROM order_items WHERE tenant_id = ? AND order_id = ? ORDER BY id')
    .all(tenantId, orderId) as Record<string, unknown>[];
  return rows.map(mapOrderItem);
}

export function getOrders(
  tenantId: number,
  options: { status?: string; limit?: number; search?: string; branchId?: number; channel?: string } = {}
): Order[] {
  const clauses: string[] = ['tenant_id = ?'];
  const params: unknown[] = [tenantId];
  if (options.branchId) {
    clauses.push('branch_id = ?');
    params.push(options.branchId);
  }
  if (options.status && options.status !== 'all') {
    clauses.push('status = ?');
    params.push(options.status);
  }
  if (options.channel && options.channel !== 'all') {
    clauses.push('channel = ?');
    params.push(options.channel);
  }
  if (options.search) {
    clauses.push('(order_number LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)');
    const term = `%${options.search}%`;
    params.push(term, term, term);
  }
  const where = `WHERE ${clauses.join(' AND ')}`;
  const limit = options.limit ? `LIMIT ${Math.max(1, Math.trunc(options.limit))}` : '';
  const rows = db
    .prepare(`SELECT * FROM orders ${where} ORDER BY datetime(created_at) DESC, id DESC ${limit}`)
    .all(...params) as Record<string, unknown>[];
  return rows.map(mapOrder);
}

export function getRecentOrders(tenantId: number, branchId: number, limit = 6): Order[] {
  const rows = db
    .prepare(
      'SELECT * FROM orders WHERE tenant_id = ? AND branch_id = ? ORDER BY datetime(created_at) DESC, id DESC LIMIT ?'
    )
    .all(tenantId, branchId, limit) as Record<string, unknown>[];
  return rows.map(mapOrder);
}

export function getActiveOrders(tenantId: number, branchId: number, limit = 5): Order[] {
  const rows = db
    .prepare(
      `SELECT * FROM orders
       WHERE tenant_id = ? AND branch_id = ? AND status IN ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery')
       ORDER BY datetime(created_at) DESC, id DESC LIMIT ?`
    )
    .all(tenantId, branchId, limit) as Record<string, unknown>[];
  return rows.map(mapOrder);
}

export function getOrderCountsByStatus(tenantId: number, branchId?: number): Record<string, number> {
  const rows = (
    branchId
      ? db.prepare('SELECT status, COUNT(*) AS count FROM orders WHERE tenant_id = ? AND branch_id = ? GROUP BY status').all(tenantId, branchId)
      : db.prepare('SELECT status, COUNT(*) AS count FROM orders WHERE tenant_id = ? GROUP BY status').all(tenantId)
  ) as Array<{ status: string; count: number }>;
  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.status] = Number(row.count);
  return counts;
}

export function getTodayRange(): { start: string; end: string } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

function daysAgoIso(days: number): string {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function localIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDashboardStats(tenantId: number, branchId: number) {
  const { start, end } = getTodayRange();
  const today = db
    .prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE tenant_id = ? AND branch_id = ? AND created_at >= ? AND created_at < ? AND status != 'cancelled'`
    )
    .get(tenantId, branchId, start, end) as { orders: number; revenue: number };

  const weekStart = daysAgoIso(6);
  const week = db
    .prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE tenant_id = ? AND branch_id = ? AND created_at >= ? AND status != 'cancelled'`
    )
    .get(tenantId, branchId, weekStart) as { orders: number; revenue: number };

  const active = db
    .prepare(
      `SELECT COUNT(*) AS count FROM orders WHERE tenant_id = ? AND branch_id = ?
       AND status IN ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery')`
    )
    .get(tenantId, branchId) as { count: number };

  const pending = db
    .prepare(`SELECT COUNT(*) AS count FROM orders WHERE tenant_id = ? AND branch_id = ? AND status = 'pending'`)
    .get(tenantId, branchId) as { count: number };

  const customers = db
    .prepare('SELECT COUNT(DISTINCT customer_phone) AS count FROM orders WHERE tenant_id = ?')
    .get(tenantId) as { count: number };

  const menuCount = db.prepare('SELECT COUNT(*) AS count FROM menu_items WHERE tenant_id = ?').get(tenantId) as {
    count: number;
  };

  const lowStock = db
    .prepare('SELECT COUNT(*) AS count FROM inventory_items WHERE tenant_id = ? AND branch_id = ? AND stock_qty <= reorder_level')
    .get(tenantId, branchId) as { count: number };

  return {
    todayOrders: Number(today.orders),
    todayRevenue: Number(today.revenue),
    weekOrders: Number(week.orders),
    weekRevenue: Number(week.revenue),
    activeOrders: Number(active.count),
    pendingOrders: Number(pending.count),
    customers: Number(customers.count),
    menuCount: Number(menuCount.count),
    lowStockCount: Number(lowStock.count),
  };
}

export function getTopItems(tenantId: number, branchId: number, days = 7, limit = 5) {
  const rows = db
    .prepare(
      `SELECT oi.name, oi.image, SUM(oi.quantity) AS qty, SUM(oi.line_total) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id AND o.tenant_id = oi.tenant_id
       WHERE o.tenant_id = ? AND o.branch_id = ? AND o.status != 'cancelled' AND o.created_at >= ?
       GROUP BY oi.name, oi.image
       ORDER BY qty DESC, revenue DESC
       LIMIT ?`
    )
    .all(tenantId, branchId, daysAgoIso(days), limit) as Array<{
    name: string;
    image: string;
    qty: number;
    revenue: number;
  }>;
  return rows.map((row) => ({ name: row.name, image: row.image, qty: Number(row.qty), revenue: Number(row.revenue) }));
}

export function getSalesByDay(tenantId: number, branchId: number, days = 14) {
  const cutoff = daysAgoIso(days - 1);
  const rows = db
    .prepare(
      `SELECT created_at, total FROM orders
       WHERE tenant_id = ? AND branch_id = ? AND created_at >= ? AND status != 'cancelled'`
    )
    .all(tenantId, branchId, cutoff) as Array<{ created_at: string; total: number }>;

  const map = new Map<string, { orders: number; revenue: number }>();
  for (const row of rows) {
    const date = new Date(row.created_at);
    if (Number.isNaN(date.getTime())) continue;
    const key = localIsoDate(date);
    const entry = map.get(key) ?? { orders: 0, revenue: 0 };
    entry.orders += 1;
    entry.revenue += Number(row.total) || 0;
    map.set(key, entry);
  }

  const out: Array<{ day: string; label: string; orders: number; revenue: number }> = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - i);
    const key = localIsoDate(date);
    const entry = map.get(key) ?? { orders: 0, revenue: 0 };
    out.push({
      day: key,
      label: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      orders: entry.orders,
      revenue: entry.revenue,
    });
  }
  return out;
}

export function getPeriodTotals(tenantId: number, branchId: number, days: number) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days <= 1 ? 0 : days - 1));
  const cutoff = start.toISOString();
  const cutoffDate = localIsoDate(start);
  const sales = db
    .prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE tenant_id = ? AND branch_id = ? AND created_at >= ? AND status != 'cancelled'`
    )
    .get(tenantId, branchId, cutoff) as { orders: number; revenue: number };

  const cost = db
    .prepare(
      `SELECT COALESCE(SUM(oi.cost_price * oi.quantity), 0) AS cost
       FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.tenant_id = oi.tenant_id
       WHERE o.tenant_id = ? AND o.branch_id = ? AND o.created_at >= ? AND o.status != 'cancelled'`
    )
    .get(tenantId, branchId, cutoff) as { cost: number };

  const expenses = db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS amount FROM expenses WHERE tenant_id = ? AND branch_id = ? AND expense_date >= ?')
    .get(tenantId, branchId, cutoffDate) as { amount: number };

  const purchases = db
    .prepare('SELECT COALESCE(SUM(total), 0) AS amount FROM purchases WHERE tenant_id = ? AND branch_id = ? AND purchase_date >= ?')
    .get(tenantId, branchId, cutoffDate) as { amount: number };

  const revenue = Number(sales.revenue);
  const foodCost = Number(cost.cost);
  const expenseTotal = Number(expenses.amount);
  const purchaseTotal = Number(purchases.amount);

  return {
    orders: Number(sales.orders),
    revenue,
    foodCost,
    expenses: expenseTotal,
    purchases: purchaseTotal,
    grossProfit: revenue - foodCost,
    netProfit: revenue - foodCost - expenseTotal,
  };
}

export function getCustomers(tenantId: number) {
  const rows = db
    .prepare(
      `SELECT customer_phone AS phone, customer_name AS name, total, status, created_at AS createdAt
       FROM orders WHERE tenant_id = ?
       ORDER BY datetime(created_at) DESC, id DESC`
    )
    .all(tenantId) as Array<{ phone: string; name: string; total: number; status: string; createdAt: string }>;

  // Group by the last 10 digits so "+880 1711 000009" and "01711000009" count as one customer.
  const groups = new Map<string, { name: string; phone: string; orders: number; spent: number; lastOrder: string }>();
  for (const row of rows) {
    const digits = String(row.phone).replace(/\D/g, '');
    const key = digits.length >= 10 ? digits.slice(-10) : String(row.phone).trim().toLowerCase();
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        name: String(row.name),
        phone: String(row.phone),
        orders: 1,
        spent: row.status === 'cancelled' ? 0 : Number(row.total),
        lastOrder: String(row.createdAt),
      });
      continue;
    }
    existing.orders += 1;
    if (row.status !== 'cancelled') existing.spent += Number(row.total);
  }
  return [...groups.values()].map((customer) => ({
    ...customer,
    ltv: customer.spent,
    tier: customer.spent >= 10000 ? 'Gold' : customer.spent >= 3000 ? 'Silver' : 'Regular',
  }));
}

/* ------------------------------------------------------------------ */
/* Inventory, suppliers, purchases, expenses                           */
/* ------------------------------------------------------------------ */

export function getInventory(tenantId: number, branchId: number): InventoryItem[] {
  const rows = db
    .prepare('SELECT * FROM inventory_items WHERE tenant_id = ? AND branch_id = ? ORDER BY name')
    .all(tenantId, branchId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    unit: String(row.unit),
    stockQty: Number(row.stock_qty),
    reorderLevel: Number(row.reorder_level),
    unitCost: Number(row.unit_cost),
    updatedAt: String(row.updated_at),
  }));
}

export function getInventoryTransactions(tenantId: number, branchId: number, limit = 20): InventoryTransaction[] {
  const rows = db
    .prepare(
      `SELECT t.*, i.name AS item_name FROM inventory_transactions t
       LEFT JOIN inventory_items i ON i.id = t.item_id AND i.tenant_id = t.tenant_id
       WHERE t.tenant_id = ? AND t.branch_id = ?
       ORDER BY datetime(t.created_at) DESC, t.id DESC LIMIT ?`
    )
    .all(tenantId, branchId, limit) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    itemId: Number(row.item_id),
    itemName: String(row.item_name ?? 'Deleted item'),
    changeQty: Number(row.change_qty),
    type: String(row.type),
    note: String(row.note),
    createdAt: String(row.created_at),
  }));
}

export function getSuppliers(tenantId: number): Supplier[] {
  const rows = db.prepare('SELECT * FROM suppliers WHERE tenant_id = ? ORDER BY name').all(tenantId) as Record<
    string,
    unknown
  >[];
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    contactPerson: String(row.contact_person),
    phone: String(row.phone),
    email: String(row.email),
    address: String(row.address),
    notes: String(row.notes),
    createdAt: String(row.created_at),
  }));
}

export function getPurchases(tenantId: number, branchId: number, limit = 100): Purchase[] {
  const rows = db
    .prepare(
      `SELECT p.*, s.name AS supplier_name, i.name AS item_name
       FROM purchases p
       LEFT JOIN suppliers s ON s.id = p.supplier_id AND s.tenant_id = p.tenant_id
       LEFT JOIN inventory_items i ON i.id = p.inventory_item_id AND i.tenant_id = p.tenant_id
       WHERE p.tenant_id = ? AND p.branch_id = ?
       ORDER BY date(p.purchase_date) DESC, p.id DESC LIMIT ?`
    )
    .all(tenantId, branchId, limit) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    supplierId: Number(row.supplier_id),
    supplierName: String(row.supplier_name ?? 'General'),
    inventoryItemId: Number(row.inventory_item_id),
    itemName: String(row.item_name ?? 'Deleted item'),
    quantity: Number(row.quantity),
    unitCost: Number(row.unit_cost),
    total: Number(row.total),
    paid: Boolean(row.paid),
    purchaseDate: String(row.purchase_date),
    note: String(row.note),
    createdAt: String(row.created_at),
  }));
}

export function getExpenses(tenantId: number, branchId: number, limit = 100): Expense[] {
  const rows = db
    .prepare(
      'SELECT * FROM expenses WHERE tenant_id = ? AND branch_id = ? ORDER BY date(expense_date) DESC, id DESC LIMIT ?'
    )
    .all(tenantId, branchId, limit) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    category: String(row.category),
    description: String(row.description),
    amount: Number(row.amount),
    expenseDate: String(row.expense_date),
    createdAt: String(row.created_at),
  }));
}

/* ------------------------------------------------------------------ */
/* Branches, tables, reservations, staff, finance                      */
/* ------------------------------------------------------------------ */

export function getBranches(tenantId: number): Branch[] {
  const rows = db.prepare('SELECT * FROM branches WHERE tenant_id = ? ORDER BY is_default DESC, id').all(tenantId) as Record<
    string,
    unknown
  >[];
  return rows.map((row) => ({
    id: Number(row.id),
    tenantId: Number(row.tenant_id),
    name: String(row.name),
    code: String(row.code),
    address: String(row.address),
    phone: String(row.phone),
    isDefault: Boolean(row.is_default),
    active: Boolean(row.active),
  }));
}

export function getTables(tenantId: number, branchId: number): DiningTable[] {
  const rows = db
    .prepare('SELECT * FROM dining_tables WHERE tenant_id = ? AND branch_id = ? ORDER BY zone, name')
    .all(tenantId, branchId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    zone: String(row.zone),
    seats: Number(row.seats),
    status: String(row.status),
    qrToken: String(row.qr_token),
  }));
}

export function getReservations(tenantId: number, branchId: number): Reservation[] {
  const rows = db
    .prepare(
      'SELECT * FROM reservations WHERE tenant_id = ? AND branch_id = ? ORDER BY datetime(reserved_at) DESC LIMIT 200'
    )
    .all(tenantId, branchId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    partySize: Number(row.party_size),
    reservedAt: String(row.reserved_at),
    tableId: Number(row.table_id),
    status: String(row.status),
    deposit: Number(row.deposit),
    note: String(row.note),
  }));
}

export function getEmployees(tenantId: number, branchId: number): Employee[] {
  const rows = db
    .prepare('SELECT * FROM employees WHERE tenant_id = ? AND branch_id = ? ORDER BY name')
    .all(tenantId, branchId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    phone: String(row.phone),
    role: String(row.role),
    salary: Number(row.salary),
    shift: String(row.shift),
    active: Boolean(row.active),
  }));
}

export function getPayroll(tenantId: number, branchId: number): PayrollItem[] {
  const rows = db
    .prepare(
      `SELECT p.*, e.name AS employee_name FROM payroll_items p
       LEFT JOIN employees e ON e.id = p.employee_id AND e.tenant_id = p.tenant_id
       WHERE p.tenant_id = ? AND p.branch_id = ? ORDER BY p.period DESC, p.id DESC LIMIT 200`
    )
    .all(tenantId, branchId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    employeeId: Number(row.employee_id),
    employeeName: String(row.employee_name ?? 'Deleted staff'),
    period: String(row.period),
    basic: Number(row.basic),
    tips: Number(row.tips),
    advances: Number(row.advances),
    deductions: Number(row.deductions),
    net: Number(row.net),
    status: String(row.status),
  }));
}

export function getLedgerAccounts(tenantId: number): LedgerAccount[] {
  const rows = db
    .prepare('SELECT * FROM ledger_accounts WHERE tenant_id = ? ORDER BY code')
    .all(tenantId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    code: String(row.code),
    name: String(row.name),
    type: String(row.type),
  }));
}

export function getJournalEntries(tenantId: number, branchId: number, limit = 100): JournalEntry[] {
  const entries = db
    .prepare(
      `SELECT * FROM journal_entries WHERE tenant_id = ? AND branch_id = ?
       ORDER BY date(entry_date) DESC, id DESC LIMIT ?`
    )
    .all(tenantId, branchId, limit) as Record<string, unknown>[];
  const lineStmt = db.prepare(
    `SELECT l.*, a.code AS account_code, a.name AS account_name FROM journal_lines l
     JOIN ledger_accounts a ON a.id = l.account_id AND a.tenant_id = ?
     WHERE l.journal_id = ? ORDER BY l.id`
  );
  return entries.map((row) => {
    const lines = lineStmt.all(tenantId, Number(row.id)) as Record<string, unknown>[];
    return {
      id: Number(row.id),
      entryNo: String(row.entry_no),
      entryDate: String(row.entry_date),
      memo: String(row.memo),
      source: String(row.source),
      sourceId: String(row.source_id),
      idempotencyKey: String(row.idempotency_key),
      createdAt: String(row.created_at),
      lines: lines.map((line) => ({
        id: Number(line.id),
        accountId: Number(line.account_id),
        accountCode: String(line.account_code),
        accountName: String(line.account_name),
        debit: Number(line.debit),
        credit: Number(line.credit),
      })),
    };
  });
}

export function getLedgerTrialBalance(tenantId: number) {
  const rows = db
    .prepare(
      `SELECT a.code, a.name, a.type,
              COALESCE(SUM(l.debit), 0) AS debit, COALESCE(SUM(l.credit), 0) AS credit
       FROM ledger_accounts a
       LEFT JOIN journal_lines l ON l.account_id = a.id
       LEFT JOIN journal_entries j ON j.id = l.journal_id AND j.tenant_id = a.tenant_id
       WHERE a.tenant_id = ?
       GROUP BY a.id ORDER BY a.code`
    )
    .all(tenantId) as Array<{ code: string; name: string; type: string; debit: number; credit: number }>;
  return rows.map((row) => ({
    code: row.code,
    name: row.name,
    type: row.type,
    debit: Number(row.debit),
    credit: Number(row.credit),
    balance: Number(row.debit) - Number(row.credit),
  }));
}

/* ------------------------------------------------------------------ */
/* Platform (super-admin)                                              */
/* ------------------------------------------------------------------ */

export type PlatformTenant = TenantInfo & { createdAt: string; orders: number; revenue: number; admins: number };

export function getPlatformTenants(): PlatformTenant[] {
  const rows = db
    .prepare(
      `SELECT t.*, p.code AS plan_code, p.name AS plan_name, p.features AS features,
              (SELECT COUNT(*) FROM orders o WHERE o.tenant_id = t.id) AS orders,
              (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.tenant_id = t.id AND o.status != 'cancelled') AS revenue,
              (SELECT COUNT(*) FROM admins a WHERE a.tenant_id = t.id) AS admins
       FROM tenants t JOIN plans p ON p.id = t.plan_id ORDER BY t.id`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => {
    let features: string[] = [];
    try {
      const parsed = JSON.parse(String(row.features || '[]')) as unknown;
      if (Array.isArray(parsed)) features = parsed.filter((f): f is string => typeof f === 'string');
    } catch {
      features = [];
    }
    return {
      id: Number(row.id),
      slug: String(row.slug),
      name: String(row.name),
      customDomain: String(row.custom_domain),
      planId: Number(row.plan_id),
      planCode: String(row.plan_code),
      planName: String(row.plan_name),
      features,
      status: String(row.status),
      billingCycle: String(row.billing_cycle),
      trialEndsAt: String(row.trial_ends_at),
      graceEndsAt: String(row.grace_ends_at),
      createdAt: String(row.created_at),
      orders: Number(row.orders),
      revenue: Number(row.revenue),
      admins: Number(row.admins),
    };
  });
}

export type PlatformPlan = {
  id: number;
  code: string;
  name: string;
  priceMonthly: number;
  features: string[];
  tenants: number;
};

export function getPlatformPlans(): PlatformPlan[] {
  const rows = db
    .prepare(
      `SELECT p.*, (SELECT COUNT(*) FROM tenants t WHERE t.plan_id = p.id) AS tenants
       FROM plans p ORDER BY p.price_monthly`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => {
    let features: string[] = [];
    try {
      const parsed = JSON.parse(String(row.features || '[]')) as unknown;
      if (Array.isArray(parsed)) features = parsed.filter((f): f is string => typeof f === 'string');
    } catch {
      features = [];
    }
    return {
      id: Number(row.id),
      code: String(row.code),
      name: String(row.name),
      priceMonthly: Number(row.price_monthly),
      features,
      tenants: Number(row.tenants),
    };
  });
}

export function getPlatformUsage() {
  const tenants = getPlatformTenants();
  const totals = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM tenants) AS tenants,
        (SELECT COUNT(*) FROM orders) AS orders,
        (SELECT COALESCE(SUM(total), 0) FROM orders WHERE status != 'cancelled') AS revenue,
        (SELECT COUNT(*) FROM menu_items) AS menuItems,
        (SELECT COUNT(*) FROM admins) AS admins`
    )
    .get() as { tenants: number; orders: number; revenue: number; menuItems: number; admins: number };
  return {
    totals: {
      tenants: Number(totals.tenants),
      orders: Number(totals.orders),
      revenue: Number(totals.revenue),
      menuItems: Number(totals.menuItems),
      admins: Number(totals.admins),
    },
    tenants,
  };
}
