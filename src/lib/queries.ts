import { db } from './db';
import { DEFAULT_SETTINGS } from './seed';
import type {
  Category,
  Expense,
  InventoryItem,
  InventoryTransaction,
  MenuItem,
  Order,
  OrderItem,
  Purchase,
  Supplier,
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

export function getSettings(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const row of rows) settings[row.key] = row.value;
  return settings;
}

export function getSetting(key: string): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? DEFAULT_SETTINGS[key] ?? '';
}

export function isOnlineOrderingOn(settings = getSettings()): boolean {
  return settings.online_ordering !== '0' && settings.is_open !== '0';
}

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */

export function getCategories(activeOnly = false): Category[] {
  const where = activeOnly ? 'WHERE active = 1' : '';
  const rows = db.prepare(`SELECT * FROM categories ${where} ORDER BY sort_order, id`).all() as Record<string, unknown>[];
  return rows.map(mapCategory);
}

export function getMenuItems(options: { activeOnly?: boolean; limit?: number } = {}): MenuItem[] {
  const where = options.activeOnly ? 'WHERE m.available = 1 AND c.active = 1' : '';
  const limit = options.limit ? `LIMIT ${Math.max(1, Math.trunc(options.limit))}` : '';
  const rows = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m
       JOIN categories c ON c.id = m.category_id
       ${where}
       ORDER BY c.sort_order, m.sort_order, m.id ${limit}`
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapMenuItem);
}

export function getFeaturedItems(limit = 6): MenuItem[] {
  const rows = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m
       JOIN categories c ON c.id = m.category_id
       WHERE m.featured = 1 AND m.available = 1 AND c.active = 1
       ORDER BY c.sort_order, m.sort_order
       LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapMenuItem);
}

export function getMenuItemById(id: number): MenuItem | null {
  const row = db
    .prepare(
      `SELECT m.*, c.name AS category_name, c.slug AS category_slug
       FROM menu_items m JOIN categories c ON c.id = m.category_id
       WHERE m.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapMenuItem(row) : null;
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export function getOrderByNumber(orderNumber: string): Order | null {
  const row = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber.trim().toUpperCase()) as
    | Record<string, unknown>
    | undefined;
  return row ? mapOrder(row) : null;
}

export function getOrderById(id: number): Order | null {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapOrder(row) : null;
}

export function getOrderItems(orderId: number): OrderItem[] {
  const rows = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(orderId) as Record<string, unknown>[];
  return rows.map(mapOrderItem);
}

export function getOrders(options: { status?: string; limit?: number; search?: string } = {}): Order[] {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (options.status && options.status !== 'all') {
    clauses.push('status = ?');
    params.push(options.status);
  }
  if (options.search) {
    clauses.push('(order_number LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)');
    const term = `%${options.search}%`;
    params.push(term, term, term);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const limit = options.limit ? `LIMIT ${Math.max(1, Math.trunc(options.limit))}` : '';
  const rows = db.prepare(`SELECT * FROM orders ${where} ORDER BY datetime(created_at) DESC, id DESC ${limit}`).all(...params) as Record<string, unknown>[];
  return rows.map(mapOrder);
}

export function getRecentOrders(limit = 6): Order[] {
  const rows = db
    .prepare('SELECT * FROM orders ORDER BY datetime(created_at) DESC, id DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapOrder);
}

export function getActiveOrders(limit = 5): Order[] {
  const rows = db
    .prepare(
      `SELECT * FROM orders
       WHERE status IN ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery')
       ORDER BY datetime(created_at) DESC, id DESC LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapOrder);
}

export function getOrderCountsByStatus(): Record<string, number> {
  const rows = db.prepare('SELECT status, COUNT(*) AS count FROM orders GROUP BY status').all() as Array<{
    status: string;
    count: number;
  }>;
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

// Calendar date (YYYY-MM-DD) in the server's local timezone.
function localIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDashboardStats() {
  const { start, end } = getTodayRange();
  const today = db
    .prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE created_at >= ? AND created_at < ? AND status != 'cancelled'`
    )
    .get(start, end) as { orders: number; revenue: number };

  const weekStart = daysAgoIso(6);
  const week = db
    .prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE created_at >= ? AND status != 'cancelled'`
    )
    .get(weekStart) as { orders: number; revenue: number };

  const active = db
    .prepare(
      `SELECT COUNT(*) AS count FROM orders WHERE status IN ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery')`
    )
    .get() as { count: number };

  const pending = db.prepare(`SELECT COUNT(*) AS count FROM orders WHERE status = 'pending'`).get() as { count: number };

  const customers = db.prepare('SELECT COUNT(DISTINCT customer_phone) AS count FROM orders').get() as { count: number };

  const menuCount = db.prepare('SELECT COUNT(*) AS count FROM menu_items').get() as { count: number };

  const lowStock = db
    .prepare('SELECT COUNT(*) AS count FROM inventory_items WHERE stock_qty <= reorder_level')
    .get() as { count: number };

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

export function getTopItems(days = 7, limit = 5) {
  const rows = db
    .prepare(
      `SELECT oi.name, oi.image, SUM(oi.quantity) AS qty, SUM(oi.line_total) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelled' AND o.created_at >= ?
       GROUP BY oi.name, oi.image
       ORDER BY qty DESC, revenue DESC
       LIMIT ?`
    )
    .all(daysAgoIso(days), limit) as Array<{ name: string; image: string; qty: number; revenue: number }>;
  return rows.map((row) => ({ name: row.name, image: row.image, qty: Number(row.qty), revenue: Number(row.revenue) }));
}

export function getSalesByDay(days = 14) {
  const cutoff = daysAgoIso(days - 1);
  const rows = db
    .prepare(
      `SELECT created_at, total FROM orders
       WHERE created_at >= ? AND status != 'cancelled'`
    )
    .all(cutoff) as Array<{ created_at: string; total: number }>;

  // Group by local calendar day so the chart labels match the server's day boundaries.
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

export function getPeriodTotals(days: number) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days <= 1 ? 0 : days - 1));
  const cutoff = start.toISOString();
  const cutoffDate = localIsoDate(start);
  const sales = db
    .prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE created_at >= ? AND status != 'cancelled'`
    )
    .get(cutoff) as { orders: number; revenue: number };

  const cost = db
    .prepare(
      `SELECT COALESCE(SUM(oi.cost_price * oi.quantity), 0) AS cost
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.created_at >= ? AND o.status != 'cancelled'`
    )
    .get(cutoff) as { cost: number };

  const expenses = db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS amount FROM expenses WHERE expense_date >= ?')
    .get(cutoffDate) as { amount: number };

  const purchases = db
    .prepare('SELECT COALESCE(SUM(total), 0) AS amount FROM purchases WHERE purchase_date >= ?')
    .get(cutoffDate) as { amount: number };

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

export function getCustomers() {
  const rows = db
    .prepare(
      `SELECT customer_phone AS phone, customer_name AS name, total, status, created_at AS createdAt
       FROM orders
       ORDER BY datetime(created_at) DESC, id DESC`
    )
    .all() as Array<{ phone: string; name: string; total: number; status: string; createdAt: string }>;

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
  return [...groups.values()];
}

/* ------------------------------------------------------------------ */
/* Inventory, suppliers, purchases, expenses                           */
/* ------------------------------------------------------------------ */

export function getInventory(): InventoryItem[] {
  const rows = db.prepare('SELECT * FROM inventory_items ORDER BY name').all() as Record<string, unknown>[];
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

export function getInventoryTransactions(limit = 20): InventoryTransaction[] {
  const rows = db
    .prepare(
      `SELECT t.*, i.name AS item_name FROM inventory_transactions t
       LEFT JOIN inventory_items i ON i.id = t.item_id
       ORDER BY datetime(t.created_at) DESC, t.id DESC LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[];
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

export function getSuppliers(): Supplier[] {
  const rows = db.prepare('SELECT * FROM suppliers ORDER BY name').all() as Record<string, unknown>[];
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

export function getPurchases(limit = 100): Purchase[] {
  const rows = db
    .prepare(
      `SELECT p.*, s.name AS supplier_name, i.name AS item_name
       FROM purchases p
       LEFT JOIN suppliers s ON s.id = p.supplier_id
       LEFT JOIN inventory_items i ON i.id = p.inventory_item_id
       ORDER BY date(p.purchase_date) DESC, p.id DESC LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[];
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

export function getExpenses(limit = 100): Expense[] {
  const rows = db
    .prepare('SELECT * FROM expenses ORDER BY date(expense_date) DESC, id DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    category: String(row.category),
    description: String(row.description),
    amount: Number(row.amount),
    expenseDate: String(row.expense_date),
    createdAt: String(row.created_at),
  }));
}
