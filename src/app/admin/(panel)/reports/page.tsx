import type { Metadata } from 'next';
import { formatMoney, formatQty } from '@/lib/format';
import { getPeriodTotals, getSalesByDay, getTopItems } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Reports' };

export default async function AdminReportsPage() {
  const scope = await getAdminScope();
  const periods = [
    { label: 'Today', days: 1, totals: getPeriodTotals(scope.tenantId, scope.branchId, 1) },
    { label: 'Last 7 days', days: 7, totals: getPeriodTotals(scope.tenantId, scope.branchId, 7) },
    { label: 'Last 30 days', days: 30, totals: getPeriodTotals(scope.tenantId, scope.branchId, 30) },
  ];
  const sales = getSalesByDay(scope.tenantId, scope.branchId, 14);
  const topItems = getTopItems(scope.tenantId, scope.branchId, 30, 8);
  const maxRevenue = Math.max(...sales.map((day) => day.revenue), 1);
  const total14 = sales.reduce((sum, day) => sum + day.revenue, 0);
  const orders14 = sales.reduce((sum, day) => sum + day.orders, 0);
  const bestDay = [...sales].sort((a, b) => b.revenue - a.revenue)[0];

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">ERP · Insights</span>
          <h1>Reports</h1>
          <p>Sales, food cost and profit for your restaurant.</p>
        </div>
      </div>

      <div className="stat-grid stat-grid--3">
        {periods.map((period) => (
          <div key={period.label} className="report-period">
            <span className="page-eyebrow">{period.label}</span>
            <strong className="report-period__revenue">{formatMoney(period.totals.revenue)}</strong>
            <small>{period.totals.orders} orders</small>
            <dl>
              <div>
                <dt>Food cost</dt>
                <dd>{formatMoney(period.totals.foodCost)}</dd>
              </div>
              <div>
                <dt>Gross profit</dt>
                <dd className={period.totals.grossProfit >= 0 ? 'is-good' : 'is-bad'}>
                  {formatMoney(period.totals.grossProfit)}
                </dd>
              </div>
              <div>
                <dt>Expenses</dt>
                <dd>{formatMoney(period.totals.expenses)}</dd>
              </div>
              <div>
                <dt>Purchases</dt>
                <dd>{formatMoney(period.totals.purchases)}</dd>
              </div>
              <div className="report-period__net">
                <dt>Net profit</dt>
                <dd className={period.totals.netProfit >= 0 ? 'is-good' : 'is-bad'}>
                  {formatMoney(period.totals.netProfit)}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Sales · last 14 days</h2>
          <span className="card-count">
            {formatMoney(total14)} · {orders14} orders
          </span>
        </div>
        <div className="bar-chart" role="img" aria-label="Daily revenue for the last 14 days">
          {sales.map((day) => {
            const height = Math.max(3, Math.round((day.revenue / maxRevenue) * 100));
            return (
              <div key={day.day} className="bar-col" title={`${day.label}: ${formatMoney(day.revenue)} · ${day.orders} orders`}>
                <span className="bar-col__value">{day.revenue > 0 ? formatMoney(day.revenue) : ''}</span>
                <div className="bar-track">
                  <div className="bar-fill" style={{ height: `${height}%` }} />
                </div>
                <span className="bar-col__label">{day.label}</span>
              </div>
            );
          })}
        </div>
        {bestDay && bestDay.revenue > 0 ? (
          <p className="card-note">
            Best day in this period: {bestDay.label} with {formatMoney(bestDay.revenue)}.
          </p>
        ) : null}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Top dishes · last 30 days</h2>
          <span className="card-count">{topItems.length}</span>
        </div>
        {topItems.length === 0 ? (
          <div className="empty">
            <p>No sales in the last 30 days.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Dish</th>
                  <th>Quantity sold</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topItems.map((item, index) => (
                  <tr key={item.name}>
                    <td>{index + 1}</td>
                    <td>
                      <span className="cell-art" aria-hidden="true">
                        {item.image}
                      </span>
                      {item.name}
                    </td>
                    <td>{formatQty(item.qty)}</td>
                    <td>
                      <strong>{formatMoney(item.revenue)}</strong>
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
