import { NextResponse } from 'next/server';
import { grantOrderAccess } from '@/lib/order-access';
import { createTenantOrder } from '@/lib/orders';
import { isTenantUsable, tenantFromRequest } from '@/lib/tenant';

export async function POST(request: Request) {
  const scope = tenantFromRequest(request);
  if (!scope) return NextResponse.json({ ok: false, error: 'Store not found.' }, { status: 404 });
  if (!isTenantUsable(scope.tenant)) {
    return NextResponse.json({ ok: false, error: 'This store is not accepting orders right now.' }, { status: 423 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }

  const keyHeader = request.headers.get('idempotency-key') || '';
  const result = createTenantOrder(scope, {
    ...payload,
    channel: 'online',
    markPaid: true,
    idempotencyKey: keyHeader || String(payload.idempotencyKey || ''),
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });

  await grantOrderAccess(result.orderId);
  return NextResponse.json({
    ok: true,
    orderNumber: result.orderNumber,
    orderId: result.orderId,
    total: result.total,
    duplicate: Boolean(result.duplicate),
    paymentStatus: 'paid',
  });
}
