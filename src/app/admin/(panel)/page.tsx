import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Boxes, ClipboardList, DollarSign, TrendingUp, Users } from 'lucide-react';
import {
  formatDateTime,
  formatMoney,
  formatQty,
  orderTypeLabel,
  statusLabel,
} from '@/lib/format';
import {
  getActiveOrders,
  getDashboardStats,
  getInventory,
  getOrders,
  getRecentOrders,
  getTopItems,
} from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Overview' };

export default async function AdminOverviewPage() {
  const scope = await getAdminScope();
  const stats = getDashboardStats(scope.tenantId, scope.branchId);
  const recentOrders = getRecentOrders(scope.tenantId, scope.branchId, 6);
  const activeOrders = getActiveOrders(scope.tenantId, scope.branchId, 5);
  const topItems = getTopItems(scope.tenantId, scope.branchId, 7, 5);
  const lowStock = getInventory(scope.tenantId, scope.branchId)
    .filter((item) => item.stockQty <= item.reorderLevel)
    .slice(0, 5);

  const cards = [
    {
      label: "Today's revenue",
      value: formatMoney(stats.todayRevenue),
      note: `${stats.todayOrders} order${stats.todayOrders === 1 ? '' : 's'} today`,
      icon: DollarSign,
      tone: 'orange',
    },
    {
      label: 'Active orders',
      value: String(stats.activeOrders),
      note: `${stats.pendingOrders} new to accept`,
      icon: ClipboardList,
      tone: 'blue',
    },
    {
      label: 'Last 7 days',
      value: formatMoney(stats.weekRevenue),
      note: `${stats.weekOrders} orders this week`,
      icon: TrendingUp,
      tone: 'green',
    },
    {
      label: 'Low stock alerts',
      value: String(stats.lowStockCount),
      note: `${stats.menuCount} dishes · ${stats.customers} customers`,
      icon: AlertTriangle,
      tone: stats.lowStockCount > 0 ? 'red' : 'green',
    },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Restaurant overview</span>
          <h1>Good to see you again</h1>
          <p>Here is what is happening in the kitchen right now.</p>
        </div>
        <div className="page-head__actions">
          <Link href="/admin/orders" className="abtn abtn--primary">
            <ClipboardList size={16} /> Manage orders
          </Link>
        </div>
      </div>

      <div className="stat-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`stat-card stat-card--${card.tone}`}>
              <span className="stat-card__icon">
                <Icon size={19} />
              </span>
              <small>{card.label}</small>
              <strong>{card.value}</strong>
              <em>{card.note}</em>
            </div>
          );
        })}
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head">
            <h2>Recent orders</h2>
            <Link href="/admin/orders" className="text-link">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="empty">
              <p>No orders yet. Share your menu link to get the first one.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Type</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.orderNumber}</strong>
                        <small>{formatDateTime(order.createdAt)}</small>
                      </td>
                      <td>
                        {order.customerName}
                        <small>{order.customerPhone}</small>
                      </td>
                      <td>{orderTypeLabel(order.orderType)}</td>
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

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>In the kitchen now</h2>
              <Link href="/admin/orders?status=pending" className="text-link">
                All active <ArrowRight size={14} />
              </Link>
            </div>
            {activeOrders.length === 0 ? (
              <div className="empty">
                <p>Nothing cooking right now.</p>
              </div>
            ) : (
              <ul className="mini-list">
                {activeOrders.map((order) => (
                  <li key={order.id}>
                    <div>
                      <strong>{order.orderNumber}</strong>
                      <small>
                        {order.customerName} · {orderTypeLabel(order.orderType)}
                      </small>
                    </div>
                    <div className="mini-list__right">
                      <strong>{formatMoney(order.total)}</strong>
                      <span className={`status-pill status-pill--${order.status}`}>{statusLabel(order.status)}</span>
                    </div>
                    <Link href={`/admin/orders/${order.id}`} className="mini-list__link" aria-label={`Open ${order.orderNumber}`}>
                      <ArrowRight size={15} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Top dishes · 7 days</h2>
              <Link href="/admin/reports" className="text-link">
                Reports <ArrowRight size={14} />
              </Link>
            </div>
            {topItems.length === 0 ? (
              <div className="empty">
                <p>No sales in the last 7 days.</p>
              </div>
            ) : (
              <ol className="top-list">
                {topItems.map((item, index) => (
                  <li key={item.name}>
                    <span className="top-list__rank">{index + 1}</span>
                    <span className="top-list__art" aria-hidden="true">
                      {item.image}
                    </span>
                    <span className="top-list__name">
                      {item.name}
                      <small>{formatQty(item.qty)} sold</small>
                    </span>
                    <strong>{formatMoney(item.revenue)}</strong>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>
            <Boxes size={17} /> Stock running low
          </h2>
          <Link href="/admin/inventory" className="text-link">
            Inventory <ArrowRight size={14} />
          </Link>
        </div>
        {lowStock.length === 0 ? (
          <div className="empty">
            <p>All stock levels are healthy.</p>
          </div>
        ) : (
          <div className="low-stock-grid">
            {lowStock.map((item) => (
              <div key={item.id} className="low-stock">
                <div>
                  <strong>{item.name}</strong>
                  <small>
                    Reorder at {formatQty(item.reorderLevel)} {item.unit}
                  </small>
                </div>
                <span className="stock-badge stock-badge--low">
                  {formatQty(item.stockQty)} {item.unit} left
                </span>
              </div>
            ))}
          </div>
        )}
        <p className="card-note">
          <Users size={14} /> {stats.customers} customers have ordered from you so far.
        </p>
      </section>
    </>
  );
}
