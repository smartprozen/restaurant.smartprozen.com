import { NextResponse } from 'next/server';
import { db, makeOrderNumber } from '@/lib/db';
import { getMenuItemById, getSettings, isOnlineOrderingOn } from '@/lib/queries';
import { normalizePhone } from '@/lib/format';
import { grantOrderAccess } from '@/lib/order-access';

type IncomingItem = { id?: unknown; qty?: unknown };

type Payload = {
  items?: unknown;
  customerName?: unknown;
  customerPhone?: unknown;
  orderType?: unknown;
  address?: unknown;
  tableNumber?: unknown;
  note?: unknown;
  paymentMethod?: unknown;
  paymentRef?: unknown;
};

const ORDER_TYPES = new Set(['delivery', 'pickup', 'dine_in']);
const PAYMENT_METHODS = new Set(['cash', 'bkash', 'nagad']);

function bad(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

export async function POST(request: Request) {
  let payload: Payload;
  try {
    payload = (await request.json()) as Payload;
  } catch {
    return bad('Invalid request.');
  }

  const settings = getSettings();
  if (!isOnlineOrderingOn(settings)) {
    return bad('Online ordering is closed right now. Please call the restaurant.', 503);
  }

  const customerName = String(payload.customerName ?? '').trim();
  const customerPhone = normalizePhone(String(payload.customerPhone ?? ''));
  const orderType = String(payload.orderType ?? '');
  const address = String(payload.address ?? '').trim();
  const tableNumber = String(payload.tableNumber ?? '').trim();
  const note = String(payload.note ?? '').trim();
  const paymentMethod = String(payload.paymentMethod ?? 'cash');
  const paymentRef = String(payload.paymentRef ?? '').trim();

  if (customerName.length < 2 || customerName.length > 80) return bad('Please enter your full name.');
  if (customerPhone.replace(/\D/g, '').length < 10 || customerPhone.length > 20) {
    return bad('Please enter a valid phone number.');
  }
  if (!ORDER_TYPES.has(orderType)) return bad('Please choose delivery, pickup or dine in.');
  if (orderType === 'delivery' && (address.length < 8 || address.length > 300)) {
    return bad('Please enter a complete delivery address.');
  }
  if (orderType === 'dine_in' && (tableNumber.length < 1 || tableNumber.length > 20)) {
    return bad('Please enter your table number.');
  }
  if (!PAYMENT_METHODS.has(paymentMethod)) return bad('Please choose a payment method.');
  if (paymentMethod !== 'cash' && (paymentRef.length < 3 || paymentRef.length > 40)) {
    return bad('Please enter the transaction ID for your mobile payment.');
  }
  if (note.length > 300) return bad('The kitchen note is too long.');

  if (!Array.isArray(payload.items) || payload.items.length === 0 || payload.items.length > 40) {
    return bad('Your cart is empty.');
  }

  type Line = { id: number; qty: number };
  const requested: Line[] = [];
  for (const raw of payload.items as IncomingItem[]) {
    const id = Number(raw?.id);
    const qty = Math.trunc(Number(raw?.qty));
    if (!Number.isInteger(id) || id <= 0 || !Number.isFinite(qty) || qty <= 0 || qty > 20) {
      return bad('One of the items in your cart is not valid.');
    }
    const existing = requested.find((line) => line.id === id);
    if (existing) existing.qty = Math.min(20, existing.qty + qty);
    else requested.push({ id, qty });
  }

  const lines: Array<{ item: NonNullable<ReturnType<typeof getMenuItemById>>; qty: number }> = [];
  for (const line of requested) {
    const item = getMenuItemById(line.id);
    if (!item) return bad('One of the dishes is no longer on the menu.');
    if (!item.available) return bad(`${item.name} is sold out right now.`);
    lines.push({ item, qty: line.qty });
  }
  const subtotal = lines.reduce((sum, line) => sum + line.item.price * line.qty, 0);

  const minOrder = Number(settings.min_order) || 0;
  if (minOrder > 0 && subtotal < minOrder) {
    return bad(`The minimum order value is \u09f3${minOrder}. Please add more items.`);
  }

  const deliveryFeeSetting = Number(settings.delivery_fee) || 0;
  const freeOver = Number(settings.free_delivery_over) || 0;
  const deliveryFee = orderType === 'delivery' && (freeOver <= 0 || subtotal < freeOver) ? deliveryFeeSetting : 0;
  const total = subtotal + deliveryFee;

  const created = new Date();
  const stamp = created.toISOString();
  const orderNumber = makeOrderNumber(db, created);

  let orderId = 0;
  try {
    const createOrder = db.transaction(() => {
      const result = db
        .prepare(
          `INSERT INTO orders
            (order_number, customer_name, customer_phone, order_type, address, table_number, note, payment_method, payment_ref, subtotal, delivery_fee, total, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
        )
        .run(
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
          stamp,
          stamp
        );
      const orderId = Number(result.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO order_items (order_id, menu_item_id, name, image, unit_price, cost_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const line of lines) {
        insertItem.run(
          orderId,
          line.item.id,
          line.item.name,
          line.item.image,
          line.item.price,
          line.item.costPrice,
          line.qty,
          line.item.price * line.qty
        );
      }
      return orderId;
    });
    orderId = createOrder();
  } catch (error) {
    console.error('Order create failed', error);
    return bad('We could not save your order. Please try again.', 500);
  }

  await grantOrderAccess(orderId);
  return NextResponse.json({ ok: true, orderNumber, total });
}
