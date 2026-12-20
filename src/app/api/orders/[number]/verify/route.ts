import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { grantOrderAccess, phonesMatch } from '@/lib/order-access';

// Public site URL from the incoming request, so redirects stay on the correct domain.
function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = forwardedHost?.split(',')[0].trim() || request.headers.get('host') || url.host;
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const proto = forwardedProto?.split(',')[0].trim() || url.protocol.replace(':', '');
  return `${proto}://${host}`;
}

export async function POST(request: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const orderNumber = decodeURIComponent(number).trim().toUpperCase();
  const base = requestOrigin(request);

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
