import { db, makeOrderNumber } from './db';
import { postJournal } from './finance';
import { getSettings, getMenuItemById } from './queries';
import { normalizePhone } from './format';
import type { TenantScope } from './tenant';

export type IncomingOrderItem = { id?: unknown; qty?: unknown };

export type CreateOrderInput = {
  items?: unknown;
  customerName?: unknown;
  customerPhone?: unknown;
  orderType?: unknown;
  address?: unknown;
  tableNumber?: unknown;
  tableToken?: unknown;
  note?: unknown;
  paymentMethod?: unknown;
  paymentRef?: unknown;
  channel?: string;
  idempotencyKey?: string;
  markPaid?: boolean;
};

export type OrderResult =
  | { ok: true; orderId: number; orderNumber: string; total: number; duplicate?: boolean }
  | { ok: false; error: string; status: number };

const ORDER_TYPES = new Set(['delivery', 'pickup', 'dine_in']);
const PAYMENT_METHODS = new Set(['cash', 'bkash', 'nagad', 'card', 'online']);

export function createTenantOrder(scope: TenantScope, payload: CreateOrderInput): OrderResult {
  const settings = getSettings(scope.tenantId);
  if (settings.storefront_mode === 'showcase' && payload.channel !== 'pos' && payload.channel !== 'counter') {
    return { ok: false, error: 'The storefront is in showcase mode. Online ordering is disabled.', status: 423 };
  }
  if (settings.is_open === '0' || settings.online_ordering === '0') {
    return { ok: false, error: 'Online ordering is closed right now. Please call the restaurant.', status: 423 };
  }

  const idempotencyKey = String(payload.idempotencyKey ?? '').trim().slice(0, 120);
  if (idempotencyKey) {
    const existing = db
      .prepare('SELECT id, order_number, total FROM orders WHERE tenant_id = ? AND idempotency_key = ?')
      .get(scope.tenantId, idempotencyKey) as { id: number; order_number: string; total: number } | undefined;
    if (existing) {
      return { ok: true, orderId: existing.id, orderNumber: existing.order_number, total: Number(existing.total), duplicate: true };
    }
  }

  const customerName = String(payload.customerName ?? '').trim();
  const customerPhone = normalizePhone(String(payload.customerPhone ?? ''));
  let orderType = String(payload.orderType ?? 'delivery');
  const tableToken = String(payload.tableToken ?? '').trim();
  let tableNumber = String(payload.tableNumber ?? '').trim();
  let tableId = 0;
  if (tableToken) {
    const table = db
      .prepare('SELECT id, name FROM dining_tables WHERE tenant_id = ? AND qr_token = ?')
      .get(scope.tenantId, tableToken) as { id: number; name: string } | undefined;
    if (!table) return { ok: false, error: 'This table QR code is not valid.', status: 404 };
    tableId = table.id;
    tableNumber = tableNumber || table.name;
    orderType = 'dine_in';
  }
  const address = String(payload.address ?? '').trim();
  const note = String(payload.note ?? '').trim();
  const paymentMethod = String(payload.paymentMethod ?? 'cash');
  const paymentRef = String(payload.paymentRef ?? '').trim();

  if (customerName.length < 2 || customerName.length > 80) return { ok: false, error: 'Please enter your full name.', status: 400 };
  if (customerPhone.replace(/\D/g, '').length < 10 || customerPhone.length > 20) {
    return { ok: false, error: 'Please enter a valid phone number.', status: 400 };
  }
  if (!ORDER_TYPES.has(orderType)) return { ok: false, error: 'Please choose delivery, pickup or dine in.', status: 400 };
  if (orderType === 'delivery' && (address.length < 8 || address.length > 300)) {
    return { ok: false, error: 'Please enter a complete delivery address.', status: 400 };
  }
  if (orderType === 'dine_in' && (tableNumber.length < 1 || tableNumber.length > 20)) {
    return { ok: false, error: 'Please enter your table number.', status: 400 };
  }
  if (!PAYMENT_METHODS.has(paymentMethod)) return { ok: false, error: 'Please choose a payment method.', status: 400 };
  if (paymentMethod !== 'cash' && paymentMethod !== 'card' && paymentMethod !== 'online' && (paymentRef.length < 3 || paymentRef.length > 40)) {
    return { ok: false, error: 'Please enter the transaction ID for your mobile payment.', status: 400 };
  }
  if (note.length > 300) return { ok: false, error: 'The kitchen note is too long.', status: 400 };
  if (!Array.isArray(payload.items) || payload.items.length === 0 || payload.items.length > 60) {
    return { ok: false, error: 'Your cart is empty.', status: 400 };
  }

  type Line = { id: number; qty: number };
  const requested: Line[] = [];
  for (const raw of payload.items as IncomingOrderItem[]) {
    const id = Number(raw?.id);
    const qty = Math.trunc(Number(raw?.qty));
    if (!Number.isInteger(id) || id <= 0 || !Number.isFinite(qty) || qty <= 0 || qty > 50) {
      return { ok: false, error: 'One of the items in your cart is not valid.', status: 400 };
    }
    const existing = requested.find((line) => line.id === id);
    if (existing) existing.qty = Math.min(50, existing.qty + qty);
    else requested.push({ id, qty });
  }

  const lines: Array<{ item: NonNullable<ReturnType<typeof getMenuItemById>>; qty: number }> = [];
  for (const line of requested) {
    const item = getMenuItemById(scope.tenantId, line.id);
    if (!item) return { ok: false, error: 'One of the dishes is no longer on the menu.', status: 400 };
    if (!item.available) return { ok: false, error: `${item.name} is sold out right now.`, status: 400 };
    lines.push({ item, qty: line.qty });
  }
  const subtotal = lines.reduce((sum, line) => sum + line.item.price * line.qty, 0);

  const minOrder = Number(settings.min_order) || 0;
  if (minOrder > 0 && subtotal < minOrder && payload.channel !== 'pos' && payload.channel !== 'counter') {
    return { ok: false, error: `The minimum order value is \u09f3${minOrder}. Please add more items.`, status: 400 };
  }

  const deliveryFeeSetting = Number(settings.delivery_fee) || 0;
  const freeOver = Number(settings.free_delivery_over) || 0;
  const deliveryFee = orderType === 'delivery' && (freeOver <= 0 || subtotal < freeOver) ? deliveryFeeSetting : 0;
  const total = subtotal + deliveryFee;
  const markPaid = Boolean(payload.markPaid) || (payload.channel !== 'pos' && payload.channel !== 'counter' && paymentMethod !== 'cash');

  const created = new Date();
  const stamp = created.toISOString();
  const orderNumber = makeOrderNumber(db, created, scope.tenantId);

  let orderId = 0;
  try {
    const createOrder = db.transaction(() => {
      const result = db
        .prepare(
          `INSERT INTO orders
            (tenant_id, branch_id, order_number, customer_name, customer_phone, order_type, address, table_number, note,
             payment_method, payment_ref, subtotal, delivery_fee, total, status, channel, table_id, payment_status,
             idempotency_key, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)`
        )
        .run(
          scope.tenantId,
          scope.branchId,
          orderNumber,
          customerName,
          customerPhone,
          orderType,
          orderType === 'delivery' ? address : '',
          orderType === 'dine_in' ? tableNumber : '',
          note,
          paymentMethod,
          paymentMethod === 'cash' ? '' : paymentRef,
          subtotal,
          deliveryFee,
          total,
          payload.channel || 'online',
          tableId,
          markPaid ? 'paid' : 'unpaid',
          idempotencyKey || `gen:${orderNumber}`,
          stamp,
          stamp
        );
      const newId = Number(result.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO order_items (tenant_id, branch_id, order_id, menu_item_id, name, image, unit_price, cost_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const line of lines) {
        insertItem.run(
          scope.tenantId,
          scope.branchId,
          newId,
          line.item.id,
          line.item.name,
          line.item.image,
          line.item.price,
          line.item.costPrice,
          line.qty,
          line.item.price * line.qty
        );
      }
      return newId;
    });
    orderId = createOrder();
  } catch (error) {
    if (idempotencyKey) {
      const raced = db
        .prepare('SELECT id, order_number, total FROM orders WHERE tenant_id = ? AND idempotency_key = ?')
        .get(scope.tenantId, idempotencyKey) as { id: number; order_number: string; total: number } | undefined;
      if (raced) {
        return { ok: true, orderId: raced.id, orderNumber: raced.order_number, total: Number(raced.total), duplicate: true };
      }
    }
    console.error('Order create failed', error);
    return { ok: false, error: 'We could not save your order. Please try again.', status: 500 };
  }

  if (markPaid) {
    try {
      postJournal(scope.tenantId, scope.branchId, {
        memo: `Sale order ${orderNumber}`,
        source: 'order',
        sourceId: String(orderId),
        idempotencyKey: `order-sale:${orderId}`,
        lines: [
          { accountCode: paymentMethod === 'cash' ? '1000' : '1010', debit: total },
          { accountCode: '4000', credit: total },
        ],
      });
    } catch (error) {
      console.error('Sale GL post failed', error);
    }
  }

  return { ok: true, orderId, orderNumber, total };
}
