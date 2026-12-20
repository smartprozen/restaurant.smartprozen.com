import { getCurrentAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import { defaultBranchId, getTenantById, hasFeature, tenantScopeFor } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

function snapshot(tenantId: number, branchId: number) {
  const orders = db
    .prepare(
      `SELECT id, order_number, customer_name, order_type, table_number, status, note, created_at, updated_at, channel
       FROM orders WHERE tenant_id = ? AND branch_id = ?
       AND status IN ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery')
       ORDER BY datetime(created_at) ASC LIMIT 60`
    )
    .all(tenantId, branchId) as Array<Record<string, unknown>>;
  const itemStmt = db.prepare('SELECT name, quantity, image FROM order_items WHERE tenant_id = ? AND order_id = ? ORDER BY id');
  return orders.map((order) => ({
    ...order,
    items: itemStmt.all(tenantId, Number(order.id)),
  }));
}

export async function GET(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return new Response('Unauthorized', { status: 401 });
  const tenant = getTenantById(admin.tenantId);
  if (!tenant) return new Response('Tenant not found', { status: 404 });
  const tenantId = tenant.id;
  const url = new URL(request.url);
  const branchId = Number(url.searchParams.get('branchId') || 0) || defaultBranchId(tenantId);
  const scope = tenantScopeFor(tenant, branchId);
  if (!admin.isSuperadmin && !hasFeature(scope, 'kds')) return new Response('Forbidden', { status: 403 });

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastPayload = '';

  const stream = new ReadableStream({
    start(controller) {
      function send(event: string, data: unknown) {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      }
      function push() {
        try {
          const data = { tenantId, branchId: scope.branchId, at: new Date().toISOString(), orders: snapshot(tenantId, scope.branchId) };
          const serialized = JSON.stringify(data);
          if (serialized !== lastPayload) {
            lastPayload = serialized;
            send('kds', data);
          }
        } catch {
          // keep stream alive
        }
      }
      send('hello', { tenantId, branchId: scope.branchId });
      push();
      timer = setInterval(push, 3000);
      request.signal.addEventListener('abort', () => {
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
    cancel() {
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
