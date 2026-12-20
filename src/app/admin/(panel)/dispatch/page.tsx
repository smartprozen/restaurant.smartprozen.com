import type { Metadata } from 'next';
import { updateOrderStatus } from '@/app/admin/actions';
import { formatDateTime, formatMoney } from '@/lib/format';
import { getOrders } from '@/lib/queries';
import { getAdminScope, requireFeature } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dispatch' };

export default async function AdminDispatchPage() {
  const scope = await getAdminScope();
  requireFeature(scope, 'dispatch');
  const orders = getOrders(scope.tenantId, { branchId: scope.branchId, limit: 300 });
  const delivery = orders.filter((order) => order.orderType === 'delivery');
  const queue = delivery.filter((order) => order.status === 'ready' || order.status === 'confirmed' || order.status === 'preparing');
  const onRoad = delivery.filter((order) => order.status === 'out_for_delivery');
  const completed = delivery.filter((order) => order.status === 'completed');
  const codCollected = completed.filter((order) => order.paymentMethod === 'cash').reduce((sum, order) => sum + order.total, 0);
  const codOpen = [...queue, ...onRoad].filter((order) => order.paymentMethod === 'cash').reduce((sum, order) => sum + order.total, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Last mile</span>
          <h1>Dispatch &amp; COD</h1>
          <p>Rider queue, live deliveries and cash-on-delivery reconciliation.</p>
        </div>
      </div>

      <div className="stat-grid stat-grid--3">
        <div className="stat-card stat-card--orange">
          <small>Ready for rider</small>
          <strong>{queue.length}</strong>
          <em>Waiting for pickup</em>
        </div>
        <div className="stat-card stat-card--blue">
          <small>On the road</small>
          <strong>{onRoad.length}</strong>
          <em>Out for delivery</em>
        </div>
        <div className="stat-card stat-card--green">
          <small>COD collected</small>
          <strong>{formatMoney(codCollected)}</strong>
          <em>{formatMoney(codOpen)} cash still open</em>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Delivery queue</h2>
          <span className="card-count">{queue.length} orders</span>
        </div>
        {queue.length === 0 ? (
          <div className="empty">
            <p>No deliveries are waiting for dispatch.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Address</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {queue.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.orderNumber}</strong>
                      <small>{formatDateTime(order.createdAt)}</small>
                    </td>
                    <td>
                      {order.customerName}
                      <small>{order.customerPhone}</small>
                    </td>
                    <td>{order.address}</td>
                    <td>
                      <strong>{formatMoney(order.total)}</strong>
                      <small>{order.paymentMethod}</small>
                    </td>
                    <td>
                      <span className={`status-pill status-pill--${order.status}`}>{order.status}</span>
                    </td>
                    <td>
                      <form action={updateOrderStatus.bind(null, order.id)}>
                        <input type="hidden" name="status" value="out_for_delivery" />
                        <input type="hidden" name="redirectTo" value="/admin/dispatch" />
                        <button type="submit" className="abtn abtn--primary abtn--sm">
                          Assign rider
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>On the road</h2>
          <span className="card-count">{onRoad.length} orders</span>
        </div>
        {onRoad.length === 0 ? (
          <div className="empty">
            <p>No riders are out right now.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {onRoad.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.orderNumber}</strong>
                    </td>
                    <td>
                      {order.customerName}
                      <small>{order.customerPhone}</small>
                    </td>
                    <td>{order.paymentMethod}</td>
                    <td>
                      <strong>{formatMoney(order.total)}</strong>
                    </td>
                    <td>
                      <form action={updateOrderStatus.bind(null, order.id)}>
                        <input type="hidden" name="status" value="completed" />
                        <input type="hidden" name="redirectTo" value="/admin/dispatch" />
                        <button type="submit" className="abtn abtn--primary abtn--sm">
                          Delivered &amp; COD received
                        </button>
                      </form>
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
