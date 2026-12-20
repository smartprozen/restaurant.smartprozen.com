import { NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { createTenantOrder } from '@/lib/orders';
import { hasFeature, isTenantUsable, tenantScopeFor, getTenantById } from '@/lib/tenant';

type SyncOrder = Record<string, unknown> & { idempotencyKey?: string; clientOrderId?: string };

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  const tenant = getTenantById(admin.tenantId);
  if (!tenant) return NextResponse.json({ ok: false, error: 'Tenant not found' }, { status: 404 });
  const branchCookie = request.headers.get('x-branch-id');
  const scope = tenantScopeFor(tenant, branchCookie ? Number(branchCookie) : undefined);
  if (!admin.isSuperadmin && (!isTenantUsable(tenant) || !hasFeature(scope, 'pos'))) {
    return NextResponse.json({ ok: false, error: 'POS is not available for this workspace.' }, { status: 403 });
  }

  let payload: { orders?: unknown };
  try {
    payload = (await request.json()) as { orders?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  if (!Array.isArray(payload.orders)) {
    return NextResponse.json({ ok: false, error: 'Expected an orders array.' }, { status: 400 });
  }

  const results: Array<Record<string, unknown>> = [];
  for (const raw of payload.orders as SyncOrder[]) {
    const key = String(raw?.idempotencyKey || raw?.clientOrderId || '').trim().slice(0, 120);
    if (!key) {
      results.push({ idempotencyKey: '', ok: false, error: 'Missing idempotency key.' });
      continue;
    }
    try {
      const existing = db
        .prepare('SELECT id, order_number, total FROM orders WHERE tenant_id = ? AND idempotency_key = ?')
        .get(scope.tenantId, `pos:${key}`) as { id: number; order_number: string; total: number } | undefined;
      if (existing) {
        results.push({
          idempotencyKey: key,
          ok: true,
          duplicate: true,
          orderId: existing.id,
          orderNumber: existing.order_number,
          total: Number(existing.total),
        });
        continue;
      }
      const result = createTenantOrder(scope, {
        ...raw,
        channel: String(raw.channel || 'pos'),
        orderType: raw.orderType || 'pickup',
        paymentMethod: raw.paymentMethod || 'cash',
        markPaid: true,
        idempotencyKey: `pos:${key}`,
      });
      if (result.ok) {
        results.push({
          idempotencyKey: key,
          ok: true,
          duplicate: Boolean(result.duplicate),
          orderId: result.orderId,
          orderNumber: result.orderNumber,
          total: result.total,
        });
      } else {
        results.push({ idempotencyKey: key, ok: false, error: result.error });
      }
    } catch (error) {
      results.push({ idempotencyKey: key, ok: false, error: error instanceof Error ? error.message : 'Sync failed' });
    }
  }

  return NextResponse.json({ ok: true, processed: results.length, results });
}
