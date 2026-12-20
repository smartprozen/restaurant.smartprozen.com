'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSession, destroySession, getCurrentAdmin, hashPassword, requireSuperAdmin, verifyPassword } from '@/lib/auth';
import { db } from '@/lib/db';
import { clamp, isOrderStatus, slugify, toNumber, todayIso } from '@/lib/format';
import { postJournal } from '@/lib/finance';
import { provisionTenant, seedPlatform } from '@/lib/schema';
import { DEFAULT_SETTINGS } from '@/lib/seed';
import { BRANCH_COOKIE, getAdminScope, hasFeature, isTenantUsable, type TenantScope } from '@/lib/tenant';
import type { ActionState } from '@/lib/types';

function now(): string {
  return new Date().toISOString();
}

async function guard(feature?: string): Promise<TenantScope> {
  const admin = await getCurrentAdmin();
  if (!admin) throw new Error('Unauthorized');
  const store = await cookies();
  const askedBranch = Number(store.get(BRANCH_COOKIE)?.value || 0);
  const scope = await getAdminScope();
  if (!admin.isSuperadmin) {
    if (!isTenantUsable(scope.tenant)) throw new Error('This workspace is suspended. Contact support.');
    if (feature && !hasFeature(scope, feature)) throw new Error('This module is not in your plan.');
  }
  if (askedBranch > 0) {
    const branch = db.prepare('SELECT id FROM branches WHERE tenant_id = ? AND id = ?').get(scope.tenantId, askedBranch);
    if (branch) return { ...scope, branchId: askedBranch };
  }
  return scope;
}

function safeRedirectTarget(value: FormDataEntryValue | null): string {
  const target = String(value || '');
  return target.startsWith('/admin') ? target : '';
}

function refreshAdmin(scope?: { tenantId: number }) {
  revalidatePath('/admin', 'layout');
  revalidatePath('/superadmin', 'layout');
  revalidatePath('/');
  revalidatePath('/menu');
  if (scope) {
    revalidatePath(`/tenant:${scope.tenantId}`);
  }
}

function failMenu(message: string, editId?: number): never {
  const extra = editId ? `&edit=${editId}` : '';
  redirect(`/admin/menu?error=${encodeURIComponent(message)}${extra}`);
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');

  if (!email || !password) return { ok: false, error: 'Please enter your email and password.' };

  const admin = db.prepare('SELECT id, email, password_hash FROM admins WHERE lower(email) = ?').get(email) as
    | { id: number; email: string; password_hash: string }
    | undefined;

  if (!admin || !verifyPassword(password, admin.password_hash)) {
    return { ok: false, error: 'Email or password is not correct.' };
  }

  await createSession(admin.id);
  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect('/admin/login');
}

/* ------------------------------------------------------------------ */
/* Scope switches                                                      */
/* ------------------------------------------------------------------ */

export async function switchBranch(formData: FormData): Promise<void> {
  const scope = await guard();
  const branchId = Math.trunc(toNumber(formData.get('branchId')));
  const branch = db.prepare('SELECT id FROM branches WHERE tenant_id = ? AND id = ? AND active = 1').get(scope.tenantId, branchId);
  const store = await cookies();
  if (branch) store.set(BRANCH_COOKIE, String(branchId), { httpOnly: true, sameSite: 'lax', path: '/' });
  const target = safeRedirectTarget(formData.get('redirectTo'));
  refreshAdmin();
  redirect(target || '/admin');
}

export async function toggleKillSwitch(formData: FormData): Promise<void> {
  const scope = await guard();
  const value = String(formData.get('value') || '0') === '1' ? '1' : '0';
  db.prepare(
    "INSERT INTO settings (tenant_id, key, value) VALUES (?, 'is_open', ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value"
  ).run(scope.tenantId, value);
  refreshAdmin(scope);
  redirect(safeRedirectTarget(formData.get('redirectTo')) || '/admin');
}

export async function setStorefrontMode(formData: FormData): Promise<void> {
  const scope = await guard('storefront');
  const mode = String(formData.get('mode') || 'transactional') === 'showcase' ? 'showcase' : 'transactional';
  db.prepare(
    "INSERT INTO settings (tenant_id, key, value) VALUES (?, 'storefront_mode', ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value"
  ).run(scope.tenantId, mode);
  refreshAdmin(scope);
  redirect((safeRedirectTarget(formData.get('redirectTo')) || '/admin/settings') + '?saved=1');
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export async function updateOrderStatus(orderId: number, formData: FormData): Promise<void> {
  const scope = await guard('orders');
  const status = String(formData.get('status') || '');
  if (!isOrderStatus(status)) redirect(`/admin/orders/${orderId}?error=status`);

  const exists = db.prepare('SELECT id, order_number, total, payment_method FROM orders WHERE id = ? AND tenant_id = ?').get(orderId, scope.tenantId) as
    | { id: number; order_number: string; total: number; payment_method: string }
    | undefined;
  if (!exists) redirect('/admin/orders?error=missing');

  db.prepare('UPDATE orders SET status = ?, payment_status = CASE WHEN ? = ? THEN ? ELSE payment_status END, updated_at = ? WHERE id = ? AND tenant_id = ?').run(
    status,
    status,
    'completed',
    'paid',
    now(),
    orderId,
    scope.tenantId
  );
  if (status === 'completed') {
    try {
      postJournal(scope.tenantId, scope.branchId, {
        memo: `Order ${exists.order_number} completed`,
        source: 'order',
        sourceId: String(exists.id),
        idempotencyKey: `order-complete:${exists.id}`,
        lines: [
          { accountCode: exists.payment_method === 'cash' ? '1000' : '1010', debit: exists.total },
          { accountCode: '4000', credit: exists.total },
        ],
      });
    } catch (error) {
      console.error('GL post failed', error);
    }
  }
  refreshAdmin(scope);
  revalidatePath(`/admin/orders/${orderId}`);
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || `/admin/orders/${orderId}?updated=1`);
}

/* ------------------------------------------------------------------ */
/* Menu: categories                                                    */
/* ------------------------------------------------------------------ */

export async function saveCategory(formData: FormData): Promise<void> {
  const scope = await guard('menu');
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim();
  const icon = String(formData.get('icon') || '').trim().slice(0, 12) || '🍽️';
  const description = String(formData.get('description') || '').trim().slice(0, 160);
  const sortOrder = clamp(Math.trunc(toNumber(formData.get('sortOrder'))), -999, 999);
  const active = formData.get('active') === 'on';

  if (name.length < 2 || name.length > 60) {
    redirect(`/admin/menu?error=${encodeURIComponent('Category name must be 2 to 60 characters.')}#categories`);
  }
  const slug = slugify(name);
  if (!slug) {
    redirect(`/admin/menu?error=${encodeURIComponent('Enter a valid category name.')}#categories`);
  }
  const duplicate = db.prepare('SELECT id FROM categories WHERE tenant_id = ? AND slug = ?').get(scope.tenantId, slug) as
    | { id: number }
    | undefined;
  if (duplicate && duplicate.id !== id) {
    redirect(`/admin/menu?error=${encodeURIComponent('Another category already uses this name.')}#categories`);
  }

  if (id > 0) {
    db.prepare(
      'UPDATE categories SET name = ?, slug = ?, icon = ?, description = ?, sort_order = ?, active = ? WHERE id = ? AND tenant_id = ?'
    ).run(name, slug, icon, description, sortOrder, active ? 1 : 0, id, scope.tenantId);
  } else {
    db.prepare(
      'INSERT INTO categories (tenant_id, branch_id, name, slug, icon, description, sort_order, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(scope.tenantId, scope.branchId, name, slug, icon, description, sortOrder, active ? 1 : 0);
  }
  refreshAdmin(scope);
  redirect('/admin/menu?saved=category#categories');
}

export async function deleteCategory(id: number, formData: FormData): Promise<void> {
  const scope = await guard('menu');
  const used = db.prepare('SELECT COUNT(*) AS count FROM menu_items WHERE tenant_id = ? AND category_id = ?').get(scope.tenantId, id) as {
    count: number;
  };
  if (used.count > 0) {
    redirect(`/admin/menu?error=${encodeURIComponent('Move or delete the dishes in this category first.')}#categories`);
  }
  db.prepare('DELETE FROM categories WHERE id = ? AND tenant_id = ?').run(id, scope.tenantId);
  refreshAdmin(scope);
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/menu?saved=category#categories');
}

/* ------------------------------------------------------------------ */
/* Menu: items                                                         */
/* ------------------------------------------------------------------ */

export async function saveMenuItem(formData: FormData): Promise<void> {
  const scope = await guard('menu');
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim();
  const categoryId = Math.trunc(toNumber(formData.get('categoryId')));
  const description = String(formData.get('description') || '').trim();
  const price = toNumber(formData.get('price'));
  const costPrice = toNumber(formData.get('costPrice'));
  const image = String(formData.get('image') || '').trim().slice(0, 16) || '🍽️';
  const badge = String(formData.get('badge') || '').trim().slice(0, 24);
  const sortOrder = clamp(Math.trunc(toNumber(formData.get('sortOrder'))), -999, 999);
  const isVeg = formData.get('isVeg') === 'on';
  const available = formData.get('available') === 'on';
  const featured = formData.get('featured') === 'on';
  const modifiers = String(formData.get('modifiers') || '').trim().slice(0, 600) || '[]';
  const isCombo = formData.get('isCombo') === 'on';

  if (name.length < 2 || name.length > 100) return failMenu('Dish name must be 2 to 100 characters.', id);
  if (description.length > 400) return failMenu('Description must be under 400 characters.', id);
  if (!Number.isFinite(price) || price <= 0 || price > 100000) return failMenu('Enter a valid selling price.', id);
  if (!Number.isFinite(costPrice) || costPrice < 0 || costPrice > 100000) {
    return failMenu('Enter a valid cost price.', id);
  }
  const category = db.prepare('SELECT id FROM categories WHERE id = ? AND tenant_id = ?').get(categoryId, scope.tenantId);
  if (!category) return failMenu('Please choose a category.', id);

  const slug = slugify(name);
  if (!slug) return failMenu('Enter a dish name with letters or numbers.', id);
  const duplicate = db.prepare('SELECT id FROM menu_items WHERE tenant_id = ? AND slug = ?').get(scope.tenantId, slug) as
    | { id: number }
    | undefined;
  if (duplicate && duplicate.id !== id) return failMenu('Another dish already uses this name.', id);

  try {
    JSON.parse(modifiers);
  } catch {
    return failMenu('Modifiers must be valid JSON.', id);
  }

  const stamp = now();
  if (id > 0) {
    const exists = db.prepare('SELECT id FROM menu_items WHERE id = ? AND tenant_id = ?').get(id, scope.tenantId);
    if (!exists) return failMenu('This dish no longer exists.');
    db.prepare(
      `UPDATE menu_items SET
        category_id = ?, name = ?, slug = ?, description = ?, price = ?, cost_price = ?,
        image = ?, badge = ?, is_veg = ?, available = ?, featured = ?, sort_order = ?,
        modifiers = ?, is_combo = ?, updated_at = ?
       WHERE id = ? AND tenant_id = ?`
    ).run(
      categoryId,
      name,
      slug,
      description,
      price,
      costPrice,
      image,
      badge,
      isVeg ? 1 : 0,
      available ? 1 : 0,
      featured ? 1 : 0,
      sortOrder,
      modifiers,
      isCombo ? 1 : 0,
      stamp,
      id,
      scope.tenantId
    );
  } else {
    db.prepare(
      `INSERT INTO menu_items
        (tenant_id, branch_id, category_id, name, slug, description, price, cost_price, image, badge, is_veg, available, featured, sort_order, modifiers, is_combo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      scope.tenantId,
      scope.branchId,
      categoryId,
      name,
      slug,
      description,
      price,
      costPrice,
      image,
      badge,
      isVeg ? 1 : 0,
      available ? 1 : 0,
      featured ? 1 : 0,
      sortOrder,
      modifiers,
      isCombo ? 1 : 0,
      stamp,
      stamp
    );
  }
  refreshAdmin(scope);
  redirect('/admin/menu?saved=item');
}

export async function toggleItemAvailability(id: number, formData: FormData): Promise<void> {
  const scope = await guard('menu');
  db.prepare(
    'UPDATE menu_items SET available = CASE available WHEN 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ? AND tenant_id = ?'
  ).run(now(), id, scope.tenantId);
  refreshAdmin(scope);
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/menu?saved=item');
}

export async function deleteMenuItem(id: number, formData: FormData): Promise<void> {
  const scope = await guard('menu');
  db.prepare('DELETE FROM menu_items WHERE id = ? AND tenant_id = ?').run(id, scope.tenantId);
  refreshAdmin(scope);
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/menu?deleted=item');
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export async function saveInventoryItem(formData: FormData): Promise<void> {
  const scope = await guard('inventory');
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim();
  const unit = String(formData.get('unit') || '').trim().slice(0, 16) || 'pcs';
  const reorderLevel = Math.max(0, toNumber(formData.get('reorderLevel')));
  const unitCost = Math.max(0, toNumber(formData.get('unitCost')));
  const openingStock = Math.max(0, toNumber(formData.get('stockQty')));
  const stamp = now();

  if (name.length < 2 || name.length > 80) {
    redirect(`/admin/inventory?error=${encodeURIComponent('Item name must be 2 to 80 characters.')}`);
  }

  if (id > 0) {
    const exists = db.prepare('SELECT id FROM inventory_items WHERE id = ? AND tenant_id = ?').get(id, scope.tenantId);
    if (!exists) redirect(`/admin/inventory?error=${encodeURIComponent('This stock item no longer exists.')}`);
    db.prepare(
      'UPDATE inventory_items SET name = ?, unit = ?, reorder_level = ?, unit_cost = ?, updated_at = ? WHERE id = ? AND tenant_id = ?'
    ).run(name, unit, reorderLevel, unitCost, stamp, id, scope.tenantId);
  } else {
    const result = db
      .prepare(
        'INSERT INTO inventory_items (tenant_id, branch_id, name, unit, stock_qty, reorder_level, unit_cost, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(scope.tenantId, scope.branchId, name, unit, openingStock, reorderLevel, unitCost, stamp);
    if (openingStock > 0) {
      db.prepare(
        'INSERT INTO inventory_transactions (tenant_id, branch_id, item_id, change_qty, type, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(Number(result.lastInsertRowid), scope.tenantId, scope.branchId, openingStock, 'adjustment', 'Opening stock', stamp);
    }
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/inventory?saved=1');
}

export async function adjustStock(formData: FormData): Promise<void> {
  const scope = await guard('inventory');
  const itemId = Math.trunc(toNumber(formData.get('itemId')));
  const mode = String(formData.get('mode') || 'in');
  const qty = toNumber(formData.get('qty'));
  const note = String(formData.get('note') || '').trim().slice(0, 160);
  const item = db
    .prepare('SELECT id, name, stock_qty FROM inventory_items WHERE id = ? AND tenant_id = ?')
    .get(itemId, scope.tenantId) as { id: number; name: string; stock_qty: number } | undefined;
  if (!item) redirect(`/admin/inventory?error=${encodeURIComponent('Stock item not found.')}`);
  if (!Number.isFinite(qty) || qty < 0) {
    redirect(`/admin/inventory?error=${encodeURIComponent('Enter a valid quantity.')}`);
  }

  let change = 0;
  let type = 'adjustment';
  if (mode === 'in') {
    change = qty;
    type = 'restock';
  } else if (mode === 'out') {
    if (qty > item.stock_qty) {
      redirect(
        `/admin/inventory?error=${encodeURIComponent(`Cannot use ${qty} ${item.name}. Only ${item.stock_qty} in stock.`)}`
      );
    }
    change = -qty;
    type = 'usage';
  } else {
    change = qty - item.stock_qty;
    type = 'adjustment';
  }
  if (change === 0 && mode !== 'set') {
    redirect(`/admin/inventory?error=${encodeURIComponent('Enter a quantity above zero.')}`);
  }

  const stamp = now();
  const nextStock = Math.max(0, item.stock_qty + change);
  const update = db.transaction(() => {
    db.prepare('UPDATE inventory_items SET stock_qty = ?, updated_at = ? WHERE id = ? AND tenant_id = ?').run(
      nextStock,
      stamp,
      item.id,
      scope.tenantId
    );
    db.prepare(
      'INSERT INTO inventory_transactions (tenant_id, branch_id, item_id, change_qty, type, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      scope.tenantId,
      scope.branchId,
      item.id,
      change,
      type,
      note || (mode === 'set' ? 'Stock count corrected' : mode === 'in' ? 'Stock added' : 'Stock used'),
      stamp
    );
  });
  update();
  revalidatePath('/admin', 'layout');
  redirect('/admin/inventory?saved=stock');
}

export async function deleteInventoryItem(id: number, formData: FormData): Promise<void> {
  const scope = await guard('inventory');
  db.prepare('DELETE FROM inventory_items WHERE id = ? AND tenant_id = ?').run(id, scope.tenantId);
  revalidatePath('/admin', 'layout');
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/inventory?deleted=1');
}

/* ------------------------------------------------------------------ */
/* Suppliers                                                           */
/* ------------------------------------------------------------------ */

export async function saveSupplier(formData: FormData): Promise<void> {
  const scope = await guard('suppliers');
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim();
  const contactPerson = String(formData.get('contactPerson') || '').trim().slice(0, 80);
  const phone = String(formData.get('phone') || '').trim().slice(0, 30);
  const email = String(formData.get('email') || '').trim().slice(0, 120);
  const address = String(formData.get('address') || '').trim().slice(0, 200);
  const notes = String(formData.get('notes') || '').trim().slice(0, 400);

  if (name.length < 2 || name.length > 100) {
    redirect(`/admin/suppliers?error=${encodeURIComponent('Supplier name must be 2 to 100 characters.')}`);
  }

  if (id > 0) {
    db.prepare(
      'UPDATE suppliers SET name = ?, contact_person = ?, phone = ?, email = ?, address = ?, notes = ? WHERE id = ? AND tenant_id = ?'
    ).run(name, contactPerson, phone, email, address, notes, id, scope.tenantId);
  } else {
    db.prepare(
      'INSERT INTO suppliers (tenant_id, branch_id, name, contact_person, phone, email, address, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(scope.tenantId, scope.branchId, name, contactPerson, phone, email, address, notes, now());
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/suppliers?saved=1');
}

export async function deleteSupplier(id: number, formData: FormData): Promise<void> {
  const scope = await guard('suppliers');
  db.prepare('DELETE FROM suppliers WHERE id = ? AND tenant_id = ?').run(id, scope.tenantId);
  revalidatePath('/admin', 'layout');
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/suppliers?deleted=1');
}

/* ------------------------------------------------------------------ */
/* Purchases                                                           */
/* ------------------------------------------------------------------ */

export async function savePurchase(formData: FormData): Promise<void> {
  const scope = await guard('purchases');
  const supplierId = Math.trunc(toNumber(formData.get('supplierId')));
  const inventoryItemId = Math.trunc(toNumber(formData.get('inventoryItemId')));
  const quantity = toNumber(formData.get('quantity'));
  const unitCost = toNumber(formData.get('unitCost'));
  const purchaseDate = String(formData.get('purchaseDate') || '').trim() || todayIso();
  const paid = formData.get('paid') === 'on';
  const note = String(formData.get('note') || '').trim().slice(0, 200);

  const item = db
    .prepare('SELECT id, name, stock_qty, unit_cost FROM inventory_items WHERE id = ? AND tenant_id = ?')
    .get(inventoryItemId, scope.tenantId) as { id: number; name: string; stock_qty: number; unit_cost: number } | undefined;
  if (!item) redirect(`/admin/purchases?error=${encodeURIComponent('Choose a stock item for this purchase.')}`);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    redirect(`/admin/purchases?error=${encodeURIComponent('Quantity must be above zero.')}`);
  }
  if (!Number.isFinite(unitCost) || unitCost < 0) {
    redirect(`/admin/purchases?error=${encodeURIComponent('Enter a valid unit cost.')}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
    redirect(`/admin/purchases?error=${encodeURIComponent('Enter a valid purchase date.')}`);
  }

  const supplier = db.prepare('SELECT name FROM suppliers WHERE id = ? AND tenant_id = ?').get(supplierId, scope.tenantId) as
    | { name: string }
    | undefined;
  const total = Math.round(quantity * unitCost * 100) / 100;
  const stamp = now();

  const record = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO purchases (tenant_id, branch_id, supplier_id, inventory_item_id, quantity, unit_cost, total, paid, purchase_date, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(scope.tenantId, scope.branchId, supplierId, item.id, quantity, unitCost, total, paid ? 1 : 0, purchaseDate, note, stamp);
    db.prepare(
      'UPDATE inventory_items SET stock_qty = stock_qty + ?, unit_cost = CASE WHEN ? > 0 THEN ? ELSE unit_cost END, updated_at = ? WHERE id = ? AND tenant_id = ?'
    ).run(quantity, unitCost, unitCost, stamp, item.id, scope.tenantId);
    db.prepare(
      'INSERT INTO inventory_transactions (tenant_id, branch_id, item_id, change_qty, type, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      scope.tenantId,
      scope.branchId,
      item.id,
      quantity,
      'purchase',
      `Purchase #${result.lastInsertRowid}${supplier ? ` from ${supplier.name}` : ''}`,
      stamp
    );
  });
  record();
  revalidatePath('/admin', 'layout');
  redirect('/admin/purchases?saved=1');
}

/* ------------------------------------------------------------------ */
/* Expenses                                                            */
/* ------------------------------------------------------------------ */

export async function saveExpense(formData: FormData): Promise<void> {
  const scope = await guard('expenses');
  const category = String(formData.get('category') || '').trim().slice(0, 40) || 'General';
  const description = String(formData.get('description') || '').trim().slice(0, 200);
  const amount = toNumber(formData.get('amount'));
  const expenseDate = String(formData.get('expenseDate') || '').trim() || todayIso();

  if (!Number.isFinite(amount) || amount <= 0) {
    redirect(`/admin/expenses?error=${encodeURIComponent('Expense amount must be above zero.')}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
    redirect(`/admin/expenses?error=${encodeURIComponent('Enter a valid expense date.')}`);
  }
  const result = db
    .prepare('INSERT INTO expenses (tenant_id, branch_id, category, description, amount, expense_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(scope.tenantId, scope.branchId, category, description, amount, expenseDate, now());
  try {
    postJournal(scope.tenantId, scope.branchId, {
      entryDate: expenseDate,
      memo: `Expense: ${category}${description ? ` - ${description}` : ''}`,
      source: 'expense',
      sourceId: String(result.lastInsertRowid),
      idempotencyKey: `expense:${result.lastInsertRowid}`,
      lines: [
        { accountCode: '5100', debit: amount },
        { accountCode: '1000', credit: amount },
      ],
    });
  } catch (error) {
    console.error('Expense GL post failed', error);
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/expenses?saved=1');
}

export async function deleteExpense(id: number, formData: FormData): Promise<void> {
  const scope = await guard('expenses');
  db.prepare('DELETE FROM expenses WHERE id = ? AND tenant_id = ?').run(id, scope.tenantId);
  revalidatePath('/admin', 'layout');
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/expenses?deleted=1');
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

const NUMERIC_KEYS = new Set(['delivery_fee', 'free_delivery_over', 'min_order']);
const TOGGLE_KEYS = new Set(['is_open', 'online_ordering', 'cod_enabled']);
const MODE_KEYS = new Set(['storefront_mode']);

export async function saveSettings(formData: FormData): Promise<void> {
  const scope = await guard();
  const upsert = db.prepare(
    'INSERT INTO settings (tenant_id, key, value) VALUES (?, ?, ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value'
  );
  const saveAll = db.transaction(() => {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (key === 'currency') continue;
      let value = String(formData.get(key) || '')
        .replace(/\r\n/g, '\n')
        .trim()
        .slice(0, 4000);
      if (NUMERIC_KEYS.has(key)) {
        const num = Number(value);
        value = String(Number.isFinite(num) && num >= 0 ? Math.min(1000000, num) : 0);
      }
      if (TOGGLE_KEYS.has(key)) value = value === '1' ? '1' : '0';
      if (MODE_KEYS.has(key)) value = value === 'showcase' ? 'showcase' : 'transactional';
      upsert.run(scope.tenantId, key, value);
    }
  });
  saveAll();
  revalidatePath('/', 'layout');
  revalidatePath('/admin', 'layout');
  redirect('/admin/settings?saved=1');
}

/* ------------------------------------------------------------------ */
/* Tables & reservations                                               */
/* ------------------------------------------------------------------ */

export async function saveTable(formData: FormData): Promise<void> {
  const scope = await guard('tables');
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim().slice(0, 40);
  const zone = String(formData.get('zone') || 'Main Hall').trim().slice(0, 40) || 'Main Hall';
  const seats = clamp(Math.trunc(toNumber(formData.get('seats'))), 1, 40);
  if (name.length < 1) redirect(`/admin/tables?error=${encodeURIComponent('Table name is required.')}`);

  if (id > 0) {
    db.prepare('UPDATE dining_tables SET name = ?, zone = ?, seats = ? WHERE id = ? AND tenant_id = ?').run(
      name,
      zone,
      seats,
      id,
      scope.tenantId
    );
  } else {
    const token = `${slugify(name) || 'table'}-${Math.random().toString(36).slice(2, 8)}`;
    db.prepare(
      'INSERT INTO dining_tables (tenant_id, branch_id, name, zone, seats, status, qr_token, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(scope.tenantId, scope.branchId, name, zone, seats, 'free', token, now());
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/tables?saved=1');
}

export async function updateTableStatus(id: number, formData: FormData): Promise<void> {
  const scope = await guard('tables');
  const status = String(formData.get('status') || 'free');
  const allowed = new Set(['free', 'occupied', 'reserved', 'cleaning']);
  if (!allowed.has(status)) redirect('/admin/tables?error=status');
  db.prepare('UPDATE dining_tables SET status = ? WHERE id = ? AND tenant_id = ?').run(status, id, scope.tenantId);
  revalidatePath('/admin', 'layout');
  redirect('/admin/tables?saved=status');
}

export async function deleteTable(id: number, formData: FormData): Promise<void> {
  const scope = await guard('tables');
  db.prepare('DELETE FROM dining_tables WHERE id = ? AND tenant_id = ?').run(id, scope.tenantId);
  revalidatePath('/admin', 'layout');
  redirect(safeRedirectTarget(formData.get('redirectTo')) || '/admin/tables?saved=1');
}

export async function saveReservation(formData: FormData): Promise<void> {
  const scope = await guard('reservations');
  const id = Math.trunc(toNumber(formData.get('id')));
  const customerName = String(formData.get('customerName') || '').trim().slice(0, 80);
  const customerPhone = String(formData.get('customerPhone') || '').trim().slice(0, 30);
  const partySize = clamp(Math.trunc(toNumber(formData.get('partySize'))), 1, 60);
  const reservedAt = String(formData.get('reservedAt') || '').trim();
  const tableId = Math.trunc(toNumber(formData.get('tableId')));
  const deposit = Math.max(0, toNumber(formData.get('deposit')));
  const note = String(formData.get('note') || '').trim().slice(0, 200);
  const status = String(formData.get('status') || 'pending');
  const allowed = new Set(['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'waitlist']);

  if (customerName.length < 2) redirect(`/admin/reservations?error=${encodeURIComponent('Customer name is required.')}`);
  if (!reservedAt) redirect(`/admin/reservations?error=${encodeURIComponent('Reservation date and time is required.')}`);
  const validStatus = allowed.has(status) ? status : 'pending';

  if (id > 0) {
    db.prepare(
      `UPDATE reservations SET customer_name = ?, customer_phone = ?, party_size = ?, reserved_at = ?, table_id = ?,
       status = ?, deposit = ?, note = ? WHERE id = ? AND tenant_id = ?`
    ).run(customerName, customerPhone, partySize, reservedAt, tableId, validStatus, deposit, note, id, scope.tenantId);
  } else {
    db.prepare(
      `INSERT INTO reservations (tenant_id, branch_id, customer_name, customer_phone, party_size, reserved_at, table_id, status, deposit, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(scope.tenantId, scope.branchId, customerName, customerPhone, partySize, reservedAt, tableId, validStatus, deposit, note, now());
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/reservations?saved=1');
}

export async function reservationStatus(id: number, formData: FormData): Promise<void> {
  const scope = await guard('reservations');
  const status = String(formData.get('status') || 'pending');
  const allowed = new Set(['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'waitlist']);
  if (!allowed.has(status)) redirect('/admin/reservations?error=status');
  db.prepare('UPDATE reservations SET status = ? WHERE id = ? AND tenant_id = ?').run(status, id, scope.tenantId);
  revalidatePath('/admin', 'layout');
  redirect(safeRedirectTarget(formData.get('redirectTo')) || '/admin/reservations?saved=status');
}

/* ------------------------------------------------------------------ */
/* Employees & payroll                                                 */
/* ------------------------------------------------------------------ */

export async function saveEmployee(formData: FormData): Promise<void> {
  const scope = await guard('employees');
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim().slice(0, 80);
  const phone = String(formData.get('phone') || '').trim().slice(0, 30);
  const role = String(formData.get('role') || 'staff').trim().slice(0, 40) || 'staff';
  const salary = Math.max(0, toNumber(formData.get('salary')));
  const shift = String(formData.get('shift') || '').trim().slice(0, 60);
  const active = formData.get('active') !== 'off';
  if (name.length < 2) redirect(`/admin/employees?error=${encodeURIComponent('Staff name is required.')}`);
  if (id > 0) {
    db.prepare(
      'UPDATE employees SET name = ?, phone = ?, role = ?, salary = ?, shift = ?, active = ? WHERE id = ? AND tenant_id = ?'
    ).run(name, phone, role, salary, shift, active ? 1 : 0, id, scope.tenantId);
  } else {
    db.prepare(
      'INSERT INTO employees (tenant_id, branch_id, name, phone, role, salary, shift, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(scope.tenantId, scope.branchId, name, phone, role, salary, shift, active ? 1 : 0, now());
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/employees?saved=1');
}

export async function deleteEmployee(id: number, formData: FormData): Promise<void> {
  const scope = await guard('employees');
  db.prepare('DELETE FROM employees WHERE id = ? AND tenant_id = ?').run(id, scope.tenantId);
  revalidatePath('/admin', 'layout');
  redirect(safeRedirectTarget(formData.get('redirectTo')) || '/admin/employees?saved=1');
}

export async function runPayroll(formData: FormData): Promise<void> {
  const scope = await guard('payroll');
  const period = String(formData.get('period') || '').trim();
  if (!/^\d{4}-\d{2}$/.test(period)) {
    redirect(`/admin/payroll?error=${encodeURIComponent('Enter the payroll period as YYYY-MM.')}`);
  }
  const tips = Math.max(0, toNumber(formData.get('tips')));
  const employees = db
    .prepare('SELECT id, salary FROM employees WHERE tenant_id = ? AND branch_id = ? AND active = 1')
    .all(scope.tenantId, scope.branchId) as Array<{ id: number; salary: number }>;
  if (employees.length === 0) {
    redirect(`/admin/payroll?error=${encodeURIComponent('Add active staff first.')}`);
  }
  const stamp = now();
  let created = 0;
  for (const employee of employees) {
    const existing = db
      .prepare('SELECT id FROM payroll_items WHERE tenant_id = ? AND employee_id = ? AND period = ?')
      .get(scope.tenantId, employee.id, period);
    if (existing) continue;
    const basic = Number(employee.salary) || 0;
    const net = Math.max(0, basic + tips);
    const result = db
      .prepare(
        `INSERT INTO payroll_items (tenant_id, branch_id, employee_id, period, basic, tips, advances, deductions, net, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, 'approved', ?)`
      )
      .run(scope.tenantId, scope.branchId, employee.id, period, basic, tips, net, stamp);
    created += 1;
    try {
      postJournal(scope.tenantId, scope.branchId, {
        entryDate: `${period}-28`,
        memo: `Payroll ${period}`,
        source: 'payroll',
        sourceId: String(result.lastInsertRowid),
        idempotencyKey: `payroll:${result.lastInsertRowid}`,
        lines: [
          { accountCode: '5200', debit: net },
          { accountCode: '1000', credit: net },
        ],
      });
    } catch (error) {
      console.error('Payroll GL post failed', error);
    }
  }
  revalidatePath('/admin', 'layout');
  redirect(`/admin/payroll?saved=${created}`);
}

/* ------------------------------------------------------------------ */
/* Finance                                                             */
/* ------------------------------------------------------------------ */

export async function saveJournal(formData: FormData): Promise<void> {
  const scope = await guard('finance');
  const entryDate = String(formData.get('entryDate') || '').trim() || todayIso();
  const memo = String(formData.get('memo') || '').trim().slice(0, 200);
  const debitAccount = String(formData.get('debitAccount') || '').trim();
  const creditAccount = String(formData.get('creditAccount') || '').trim();
  const amount = toNumber(formData.get('amount'));
  if (!memo || !debitAccount || !creditAccount || amount <= 0) {
    redirect(`/admin/finance?error=${encodeURIComponent('Enter a memo, both accounts and a positive amount.')}`);
  }
  try {
    postJournal(scope.tenantId, scope.branchId, {
      entryDate,
      memo,
      source: 'manual',
      idempotencyKey: `manual:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
      lines: [
        { accountCode: debitAccount, debit: amount },
        { accountCode: creditAccount, credit: amount },
      ],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not post journal.';
    redirect(`/admin/finance?error=${encodeURIComponent(message)}`);
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/finance?saved=1');
}

/* ------------------------------------------------------------------ */
/* Super-admin plane                                                   */
/* ------------------------------------------------------------------ */

export async function provisionTenantAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireSuperAdmin();
  const slug = String(formData.get('slug') || '').trim();
  const name = String(formData.get('name') || '').trim();
  const planCode = String(formData.get('planCode') || 'basic');
  const customDomain = String(formData.get('customDomain') || '').trim().toLowerCase();
  const ownerName = String(formData.get('ownerName') || '').trim();
  const ownerEmail = String(formData.get('ownerEmail') || '').trim().toLowerCase();
  const ownerPassword = String(formData.get('ownerPassword') || '');
  const sampleMenu = formData.get('sampleMenu') !== 'off';

  if (!slug || !name || ownerName.length < 2 || !ownerEmail || ownerPassword.length < 8) {
    return { ok: false, error: 'Fill slug, name, owner name, owner email and a password of 8+ characters.' };
  }
  if (!admin) return { ok: false, error: 'Unauthorized' };
  try {
    const result = provisionTenant(db, {
      slug,
      name,
      planCode,
      customDomain,
      ownerName,
      ownerEmail,
      ownerPasswordHash: hashPassword(ownerPassword),
      sampleMenu,
    });
    revalidatePath('/superadmin', 'layout');
    return { ok: true, message: `Tenant "${name}" created (id ${result.tenantId}). Login: ${ownerEmail}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Provisioning failed.' };
  }
}

export async function updateTenantAction(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = Math.trunc(toNumber(formData.get('id')));
  const action = String(formData.get('action') || '');
  const tenant = db.prepare('SELECT id, status, trial_ends_at FROM tenants WHERE id = ?').get(id) as
    | { id: number; status: string; trial_ends_at: string }
    | undefined;
  if (!tenant) redirect('/superadmin/tenants?error=missing');
  const stamp = now();

  if (action === 'suspend') {
    db.prepare("UPDATE tenants SET status = 'suspended', updated_at = ? WHERE id = ?").run(stamp, id);
  } else if (action === 'activate') {
    db.prepare("UPDATE tenants SET status = 'active', grace_ends_at = '', updated_at = ? WHERE id = ?").run(stamp, id);
  } else if (action === 'grace') {
    const grace = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare("UPDATE tenants SET status = 'grace', grace_ends_at = ?, updated_at = ? WHERE id = ?").run(grace, stamp, id);
  } else if (action === 'plan') {
    const planId = Math.trunc(toNumber(formData.get('planId')));
    const plan = db.prepare('SELECT id FROM plans WHERE id = ?').get(planId);
    if (plan) db.prepare('UPDATE tenants SET plan_id = ?, updated_at = ? WHERE id = ?').run(planId, stamp, id);
  } else if (action === 'billing') {
    const cycle = String(formData.get('billingCycle') || 'monthly') === 'yearly' ? 'yearly' : 'monthly';
    db.prepare('UPDATE tenants SET billing_cycle = ?, updated_at = ? WHERE id = ?').run(cycle, stamp, id);
  } else if (action === 'domain') {
    const domain = String(formData.get('customDomain') || '').trim().toLowerCase();
    db.prepare('UPDATE tenants SET custom_domain = ?, updated_at = ? WHERE id = ?').run(domain, stamp, id);
  } else if (action === 'reset_trial') {
    const trialEnds = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare("UPDATE tenants SET status = 'trial', trial_ends_at = ?, grace_ends_at = '', updated_at = ? WHERE id = ?").run(
      trialEnds,
      stamp,
      id
    );
  }
  seedPlatform(db);
  revalidatePath('/superadmin', 'layout');
  redirect('/superadmin/tenants?saved=1');
}

export async function savePlanAction(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim().slice(0, 60);
  const price = Math.max(0, toNumber(formData.get('priceMonthly')));
  const features = formData.getAll('features').map(String).filter(Boolean);
  if (id <= 0 || !name) redirect('/superadmin/plans?error=invalid');
  const plan = db.prepare('SELECT id FROM plans WHERE id = ?').get(id);
  if (!plan) redirect('/superadmin/plans?error=missing');
  db.prepare('UPDATE plans SET name = ?, price_monthly = ?, features = ? WHERE id = ?').run(
    name,
    price,
    JSON.stringify(features),
    id
  );
  revalidatePath('/superadmin', 'layout');
  redirect('/superadmin/plans?saved=1');
}

export async function runBillingSweepAction(): Promise<void> {
  await requireSuperAdmin();
  const tenants = db.prepare("SELECT id, status, trial_ends_at, grace_ends_at FROM tenants WHERE status IN ('trial', 'grace')").all() as Array<{
    id: number;
    status: string;
    trial_ends_at: string;
    grace_ends_at: string;
  }>;
  const stamp = now();
  for (const tenant of tenants) {
    const nowMs = Date.now();
    if (tenant.status === 'trial' && tenant.trial_ends_at && Date.parse(tenant.trial_ends_at) < nowMs) {
      const grace = new Date(nowMs + 7 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare("UPDATE tenants SET status = 'grace', grace_ends_at = ?, updated_at = ? WHERE id = ?").run(grace, stamp, tenant.id);
    } else if (tenant.status === 'grace' && tenant.grace_ends_at && Date.parse(tenant.grace_ends_at) < nowMs) {
      db.prepare("UPDATE tenants SET status = 'suspended', updated_at = ? WHERE id = ?").run(stamp, tenant.id);
    }
  }
  revalidatePath('/superadmin', 'layout');
  redirect('/superadmin/tenants?swept=1');
}
