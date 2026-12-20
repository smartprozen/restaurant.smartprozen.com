'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createSession, destroySession, getCurrentAdmin, verifyPassword } from '@/lib/auth';
import { db } from '@/lib/db';
import { clamp, isOrderStatus, slugify, toNumber, todayIso } from '@/lib/format';
import { DEFAULT_SETTINGS } from '@/lib/seed';
import type { ActionState } from '@/lib/types';

function now(): string {
  return new Date().toISOString();
}

async function guard() {
  const admin = await getCurrentAdmin();
  if (!admin) throw new Error('Unauthorized');
  return admin;
}

function safeRedirectTarget(value: FormDataEntryValue | null): string {
  const target = String(value || '');
  return target.startsWith('/admin') ? target : '';
}

function refreshAdmin() {
  revalidatePath('/admin', 'layout');
  revalidatePath('/');
  revalidatePath('/menu');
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
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export async function updateOrderStatus(orderId: number, formData: FormData): Promise<void> {
  await guard();
  const status = String(formData.get('status') || '');
  if (!isOrderStatus(status)) redirect(`/admin/orders/${orderId}?error=status`);

  const exists = db.prepare('SELECT id FROM orders WHERE id = ?').get(orderId);
  if (!exists) redirect('/admin/orders?error=missing');

  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now(), orderId);
  refreshAdmin();
  revalidatePath(`/admin/orders/${orderId}`);
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || `/admin/orders/${orderId}?updated=1`);
}

/* ------------------------------------------------------------------ */
/* Menu: categories                                                    */
/* ------------------------------------------------------------------ */

export async function saveCategory(formData: FormData): Promise<void> {
  await guard();
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim();
  const icon = String(formData.get('icon') || '').trim().slice(0, 12) || '\ud83c\udf7d\ufe0f';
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
  const duplicate = db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug) as { id: number } | undefined;
  if (duplicate && duplicate.id !== id) {
    redirect(`/admin/menu?error=${encodeURIComponent('Another category already uses this name.')}#categories`);
  }

  if (id > 0) {
    db.prepare(
      'UPDATE categories SET name = ?, slug = ?, icon = ?, description = ?, sort_order = ?, active = ? WHERE id = ?'
    ).run(name, slug, icon, description, sortOrder, active ? 1 : 0, id);
  } else {
    db.prepare(
      'INSERT INTO categories (name, slug, icon, description, sort_order, active) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(name, slug, icon, description, sortOrder, active ? 1 : 0);
  }
  refreshAdmin();
  redirect('/admin/menu?saved=category#categories');
}

export async function deleteCategory(id: number, formData: FormData): Promise<void> {
  await guard();
  const used = db.prepare('SELECT COUNT(*) AS count FROM menu_items WHERE category_id = ?').get(id) as {
    count: number;
  };
  if (used.count > 0) {
    redirect(
      `/admin/menu?error=${encodeURIComponent('Move or delete the dishes in this category first.')}#categories`
    );
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  refreshAdmin();
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/menu?saved=category#categories');
}

/* ------------------------------------------------------------------ */
/* Menu: items                                                         */
/* ------------------------------------------------------------------ */

export async function saveMenuItem(formData: FormData): Promise<void> {
  await guard();
  const id = Math.trunc(toNumber(formData.get('id')));
  const name = String(formData.get('name') || '').trim();
  const categoryId = Math.trunc(toNumber(formData.get('categoryId')));
  const description = String(formData.get('description') || '').trim();
  const price = toNumber(formData.get('price'));
  const costPrice = toNumber(formData.get('costPrice'));
  const image = String(formData.get('image') || '').trim().slice(0, 16) || '\ud83c\udf7d\ufe0f';
  const badge = String(formData.get('badge') || '').trim().slice(0, 24);
  const sortOrder = clamp(Math.trunc(toNumber(formData.get('sortOrder'))), -999, 999);
  const isVeg = formData.get('isVeg') === 'on';
  const available = formData.get('available') === 'on';
  const featured = formData.get('featured') === 'on';

  if (name.length < 2 || name.length > 100) return failMenu('Dish name must be 2 to 100 characters.', id);
  if (description.length > 400) return failMenu('Description must be under 400 characters.', id);
  if (!Number.isFinite(price) || price <= 0 || price > 100000) return failMenu('Enter a valid selling price.', id);
  if (!Number.isFinite(costPrice) || costPrice < 0 || costPrice > 100000) {
    return failMenu('Enter a valid cost price.', id);
  }
  const category = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!category) return failMenu('Please choose a category.', id);

  const slug = slugify(name);
  if (!slug) return failMenu('Enter a dish name with letters or numbers.', id);
  const duplicate = db.prepare('SELECT id FROM menu_items WHERE slug = ?').get(slug) as { id: number } | undefined;
  if (duplicate && duplicate.id !== id) return failMenu('Another dish already uses this name.', id);

  const stamp = now();
  if (id > 0) {
    const exists = db.prepare('SELECT id FROM menu_items WHERE id = ?').get(id);
    if (!exists) return failMenu('This dish no longer exists.');
    db.prepare(
      `UPDATE menu_items SET
        category_id = ?, name = ?, slug = ?, description = ?, price = ?, cost_price = ?,
        image = ?, badge = ?, is_veg = ?, available = ?, featured = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`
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
      stamp,
      id
    );
  } else {
    db.prepare(
      `INSERT INTO menu_items
        (category_id, name, slug, description, price, cost_price, image, badge, is_veg, available, featured, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
      stamp,
      stamp
    );
  }
  refreshAdmin();
  redirect('/admin/menu?saved=item');
}

export async function toggleItemAvailability(id: number, formData: FormData): Promise<void> {
  await guard();
  db.prepare('UPDATE menu_items SET available = CASE available WHEN 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?').run(
    now(),
    id
  );
  refreshAdmin();
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/menu?saved=item');
}

export async function deleteMenuItem(id: number, formData: FormData): Promise<void> {
  await guard();
  db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
  refreshAdmin();
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/menu?deleted=item');
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export async function saveInventoryItem(formData: FormData): Promise<void> {
  await guard();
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
    const exists = db.prepare('SELECT id FROM inventory_items WHERE id = ?').get(id);
    if (!exists) redirect(`/admin/inventory?error=${encodeURIComponent('This stock item no longer exists.')}`);
    db.prepare('UPDATE inventory_items SET name = ?, unit = ?, reorder_level = ?, unit_cost = ?, updated_at = ? WHERE id = ?').run(
      name,
      unit,
      reorderLevel,
      unitCost,
      stamp,
      id
    );
  } else {
    const result = db
      .prepare('INSERT INTO inventory_items (name, unit, stock_qty, reorder_level, unit_cost, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(name, unit, openingStock, reorderLevel, unitCost, stamp);
    if (openingStock > 0) {
      db.prepare('INSERT INTO inventory_transactions (item_id, change_qty, type, note, created_at) VALUES (?, ?, ?, ?, ?)').run(
        Number(result.lastInsertRowid),
        openingStock,
        'adjustment',
        'Opening stock',
        stamp
      );
    }
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/inventory?saved=1');
}

export async function adjustStock(formData: FormData): Promise<void> {
  await guard();
  const itemId = Math.trunc(toNumber(formData.get('itemId')));
  const mode = String(formData.get('mode') || 'in');
  const qty = toNumber(formData.get('qty'));
  const note = String(formData.get('note') || '').trim().slice(0, 160);
  const item = db.prepare('SELECT id, name, stock_qty FROM inventory_items WHERE id = ?').get(itemId) as
    | { id: number; name: string; stock_qty: number }
    | undefined;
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
        `/admin/inventory?error=${encodeURIComponent(
          `Cannot use ${qty} ${item.name}. Only ${item.stock_qty} in stock.`
        )}`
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
    db.prepare('UPDATE inventory_items SET stock_qty = ?, updated_at = ? WHERE id = ?').run(nextStock, stamp, item.id);
    db.prepare('INSERT INTO inventory_transactions (item_id, change_qty, type, note, created_at) VALUES (?, ?, ?, ?, ?)').run(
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
  await guard();
  db.prepare('DELETE FROM inventory_items WHERE id = ?').run(id);
  revalidatePath('/admin', 'layout');
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/inventory?deleted=1');
}

/* ------------------------------------------------------------------ */
/* Suppliers                                                           */
/* ------------------------------------------------------------------ */

export async function saveSupplier(formData: FormData): Promise<void> {
  await guard();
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
      'UPDATE suppliers SET name = ?, contact_person = ?, phone = ?, email = ?, address = ?, notes = ? WHERE id = ?'
    ).run(name, contactPerson, phone, email, address, notes, id);
  } else {
    db.prepare(
      'INSERT INTO suppliers (name, contact_person, phone, email, address, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(name, contactPerson, phone, email, address, notes, now());
  }
  revalidatePath('/admin', 'layout');
  redirect('/admin/suppliers?saved=1');
}

export async function deleteSupplier(id: number, formData: FormData): Promise<void> {
  await guard();
  db.prepare('DELETE FROM suppliers WHERE id = ?').run(id);
  revalidatePath('/admin', 'layout');
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/suppliers?deleted=1');
}

/* ------------------------------------------------------------------ */
/* Purchases                                                           */
/* ------------------------------------------------------------------ */

export async function savePurchase(formData: FormData): Promise<void> {
  await guard();
  const supplierId = Math.trunc(toNumber(formData.get('supplierId')));
  const inventoryItemId = Math.trunc(toNumber(formData.get('inventoryItemId')));
  const quantity = toNumber(formData.get('quantity'));
  const unitCost = toNumber(formData.get('unitCost'));
  const purchaseDate = String(formData.get('purchaseDate') || '').trim() || todayIso();
  const paid = formData.get('paid') === 'on';
  const note = String(formData.get('note') || '').trim().slice(0, 200);

  const item = db.prepare('SELECT id, name, stock_qty, unit_cost FROM inventory_items WHERE id = ?').get(inventoryItemId) as
    | { id: number; name: string; stock_qty: number; unit_cost: number }
    | undefined;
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

  const supplier = db.prepare('SELECT name FROM suppliers WHERE id = ?').get(supplierId) as { name: string } | undefined;
  const total = Math.round(quantity * unitCost * 100) / 100;
  const stamp = now();

  const record = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO purchases (supplier_id, inventory_item_id, quantity, unit_cost, total, paid, purchase_date, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(supplierId, item.id, quantity, unitCost, total, paid ? 1 : 0, purchaseDate, note, stamp);
    db.prepare('UPDATE inventory_items SET stock_qty = stock_qty + ?, unit_cost = CASE WHEN ? > 0 THEN ? ELSE unit_cost END, updated_at = ? WHERE id = ?').run(
      quantity,
      unitCost,
      unitCost,
      stamp,
      item.id
    );
    db.prepare('INSERT INTO inventory_transactions (item_id, change_qty, type, note, created_at) VALUES (?, ?, ?, ?, ?)').run(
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
  await guard();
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
  db.prepare('INSERT INTO expenses (category, description, amount, expense_date, created_at) VALUES (?, ?, ?, ?, ?)').run(
    category,
    description,
    amount,
    expenseDate,
    now()
  );
  revalidatePath('/admin', 'layout');
  redirect('/admin/expenses?saved=1');
}

export async function deleteExpense(id: number, formData: FormData): Promise<void> {
  await guard();
  db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  revalidatePath('/admin', 'layout');
  const target = safeRedirectTarget(formData.get('redirectTo'));
  redirect(target || '/admin/expenses?deleted=1');
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

const NUMERIC_KEYS = new Set(['delivery_fee', 'free_delivery_over', 'min_order']);
const TOGGLE_KEYS = new Set(['is_open', 'online_ordering']);

export async function saveSettings(formData: FormData): Promise<void> {
  await guard();
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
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
      upsert.run(key, value);
    }
  });
  saveAll();
  revalidatePath('/', 'layout');
  revalidatePath('/admin', 'layout');
  redirect('/admin/settings?saved=1');
}
