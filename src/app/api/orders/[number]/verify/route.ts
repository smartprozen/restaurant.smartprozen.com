import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { grantOrderAccess, phonesMatch } from '@/lib/order-access';

export async function POST(request: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const orderNumber = decodeURIComponent(number).trim().toUpperCase();
  const base = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  const order = db
    .prepare('SELECT id, order_number, customer_phone FROM orders WHERE order_number = ?')
    .get(orderNumber) as { id: number; order_number: string; customer_phone: string } | undefined;

  if (!order) {
    return NextResponse.redirect(new URL('/track', base), 303);
  }

  let phone = '';
  try {
    const form = await request.formData();
    phone = String(form.get('phone') || '');
  } catch {
    phone = '';
  }

  if (!phonesMatch(phone, order.customer_phone)) {
    return NextResponse.redirect(new URL(`/order/${order.order_number}?verify=failed`, base), 303);
  }

  await grantOrderAccess(order.id);
  return NextResponse.redirect(new URL(`/order/${order.order_number}`, base), 303);
}
