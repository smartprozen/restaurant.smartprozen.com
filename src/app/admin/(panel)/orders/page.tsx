import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { formatDateTime, formatMoney, orderTypeLabel, paymentLabel, statusLabel } from '@/lib/format';
import { ORDER_STATUSES } from '@/lib/format';
import { getOrderCountsByStatus, getOrders } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Orders' };

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status, q } = await searchParams;
  const activeStatus = status && (ORDER_STATUSES as string[]).includes(status) ? status : 'all';
  const query = (q || '').trim();

  const scope = await getAdminScope();
  const orders = getOrders(scope.tenantId, { status: activeStatus, search: query, limit: 300, branchId: scope.branchId });
  const counts = getOrderCountsByStatus(scope.tenantId, scope.branchId);
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

  const tabs: Array<{ key: string; label: string; count: number }> = [
    { key: 'all', label: 'All', count: total },
    ...ORDER_STATUSES.map((key) => ({ key, label: statusLabel(key), count: counts[key] || 0 })),
  ];

  function hrefFor(nextStatus: string) {
    const params = new URLSearchParams();
    if (nextStatus !== 'all') params.set('status', nextStatus);
    if (query) params.set('q', query);
    const qs = params.toString();
    return `/admin/orders${qs ? `?${qs}` : ''}`;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Order management</span>
          <h1>Orders</h1>
          <p>Accept new orders, update status and keep customers informed.</p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-tabs">
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={hrefFor(tab.key)}
              className={`filter-tab ${activeStatus === tab.key ? 'is-active' : ''}`}
            >
              {tab.label} <em>{tab.count}</em>
            </Link>
          ))}
        </div>
        <form action="/admin/orders" method="get" className="search-form">
          {activeStatus !== 'all' ? <input type="hidden" name="status" value={activeStatus} /> : null}
          <Search size={16} />
          <input type="search" name="q" defaultValue={query} placeholder="Search order, name or phone" aria-label="Search orders" />
          <button type="submit" className="abtn abtn--ghost abtn--sm">
            Search
          </button>
        </form>
      </div>

      <section className="card">
        {orders.length === 0 ? (
          <div className="empty">
            <p>No orders match this filter.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.orderNumber}</strong>
                      <small>{formatDateTime(order.createdAt)}</small>
                    </td>
                    <td>
                      {order.customerName}
                      <small>{order.customerPhone}</small>
                    </td>
                    <td>
                      {orderTypeLabel(order.orderType)}
                      {order.orderType === 'dine_in' && order.tableNumber ? <small>Table {order.tableNumber}</small> : null}
                    </td>
                    <td>{paymentLabel(order.paymentMethod)}</td>
                    <td>
                      <strong>{formatMoney(order.total)}</strong>
                    </td>
                    <td>
                      <span className={`status-pill status-pill--${order.status}`}>{statusLabel(order.status)}</span>
                    </td>
                    <td>
                      <Link href={`/admin/orders/${order.id}`} className="abtn abtn--ghost abtn--sm">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
