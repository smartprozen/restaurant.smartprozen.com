import type { Metadata } from 'next';
import { formatDate, formatMoney } from '@/lib/format';
import { getPlatformUsage } from '@/lib/queries';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Usage · Super Admin' };

export default async function SuperadminUsagePage() {
  const { totals, tenants } = getPlatformUsage();
  const maxOrders = Math.max(...tenants.map((tenant) => tenant.orders), 1);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Platform health</span>
          <h1>Usage &amp; Health</h1>
          <p>Cross-tenant order volume, revenue, menu size and account status.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card stat-card--orange">
          <small>Tenants</small>
          <strong>{totals.tenants}</strong>
          <em>On one shared database</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>Total orders</small>
          <strong>{totals.orders}</strong>
          <em>{totals.revenue > 0 ? formatMoney(totals.revenue) : 'No sales'} all time</em>
        </div>
        <div className="stat-card stat-card--green">
          <small>Menu items</small>
          <strong>{totals.menuItems}</strong>
          <em>Across all restaurants</em>
        </div>
        <div className="stat-card stat-card--red">
          <small>Admin logins</small>
          <strong>{totals.admins}</strong>
          <em>Tenant scoped users</em>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Tenant health</h2>
          <span className="card-count">{tenants.length} rows</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Restaurant</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Orders</th>
                <th>Revenue</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((tenant) => (
                <tr key={tenant.id}>
                  <td>
                    <strong>{tenant.name}</strong>
                    <small>{tenant.slug}</small>
                  </td>
                  <td>{tenant.planName}</td>
                  <td>
                    <span className="status-pill">{tenant.status}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong>{tenant.orders}</strong>
                      <span style={{ height: 6, width: `${Math.round((tenant.orders / maxOrders) * 90)}px`, minWidth: 4, background: '#e07a3f', borderRadius: 4, display: 'inline-block' }} />
                    </div>
                  </td>
                  <td>{formatMoney(tenant.revenue)}</td>
                  <td>{formatDate(tenant.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
