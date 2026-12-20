import type { Metadata } from 'next';
import { formatDateTime, formatMoney } from '@/lib/format';
import { getCustomers } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Customers' };

export default async function AdminCustomersPage() {
  const scope = await getAdminScope();
  const customers = getCustomers(scope.tenantId);
  const repeat = customers.filter((customer) => customer.orders > 1).length;
  const totalSpent = customers.reduce((sum, customer) => sum + customer.spent, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">CRM</span>
          <h1>Customers</h1>
          <p>Everyone who has placed an order, with their order count and lifetime value.</p>
        </div>
      </div>

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Total customers</small>
          <strong>{customers.length}</strong>
          <em>Unique phone numbers</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>Repeat customers</small>
          <strong>{repeat}</strong>
          <em>Ordered more than once</em>
        </div>
        <div className="stat-card stat-card--green">
          <small>Customer value</small>
          <strong>{formatMoney(totalSpent)}</strong>
          <em>Total order value</em>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Customer list</h2>
          <span className="card-count">{customers.length}</span>
        </div>
        {customers.length === 0 ? (
          <div className="empty">
            <p>No customers yet. They appear here after the first order.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Orders</th>
                  <th>Total spent</th>
                  <th>Last order</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.phone}>
                    <td>
                      <strong>{customer.name}</strong>
                    </td>
                    <td>
                      <a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}>{customer.phone}</a>
                    </td>
                    <td>
                      <span className="tag">{customer.orders}</span>
                    </td>
                    <td>
                      <strong>{formatMoney(customer.spent)}</strong>
                    </td>
                    <td>{formatDateTime(customer.lastOrder)}</td>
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
