import { notFound, redirect } from 'next/navigation';
import { getOrderById, getOrderByNumber } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export default async function TrackOrderRedirectPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const raw = decodeURIComponent(orderId).trim();
  const scope = await getStoreScope();
  const tenantId = scope?.tenantId ?? 1;
  if (/^\d+$/.test(raw)) {
    const order = getOrderById(tenantId, Number(raw));
    if (order) redirect(`/order/${order.orderNumber}`);
  }
  const byNumber = getOrderByNumber(tenantId, raw);
  if (byNumber) redirect(`/order/${byNumber.orderNumber}`);
  notFound();
}
