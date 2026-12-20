import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Clock, MapPin, Phone, Truck, UtensilsCrossed } from 'lucide-react';
import { updateOrderStatus } from '@/app/admin/actions';
import {
  ORDER_STATUSES,
  formatDateTime,
  formatMoney,
  orderTypeLabel,
  paymentLabel,
  statusLabel,
} from '@/lib/format';
import { getOrderById, getOrderItems } from '@/lib/queries';
import { getAdminScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Order details' };

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ updated?: string }>;
}) {
  const { id } = await params;
  const { updated } = await searchParams;
  const orderId = Number(id);
  const scope = await getAdminScope();
  const order = Number.isInteger(orderId) ? getOrderById(scope.tenantId, orderId) : null;
  if (!order) notFound();

  const items = getOrderItems(scope.tenantId, order.id);

  return (
    <>
      <div className="page-head">
        <div>
          <Link href="/admin/orders" className="back-link">
            <ArrowLeft size={15} /> Back to orders
          </Link>
          <span className="page-eyebrow">Order detail</span>
          <h1>{order.orderNumber}</h1>
          <p>
            Placed on {formatDateTime(order.createdAt)} · Last update {formatDateTime(order.updatedAt)}
          </p>
        </div>
        <div className="page-head__actions">
          <span className={`status-pill status-pill--${order.status}`}>{statusLabel(order.status)}</span>
        </div>
      </div>

      {updated ? (
        <div className="flash flash--ok">
          <CheckCircle2 size={17} /> Order status is updated.
        </div>
      ) : null}

      <div className="order-admin-grid">
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>Items</h2>
              <span className="card-count">{items.reduce((sum, item) => sum + item.quantity, 0)} pcs</span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Dish</th>
                    <th>Price</th>
                    <th>Qty</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="cell-art" aria-hidden="true">
                          {item.image}
                        </span>
                        {item.name}
                      </td>
                      <td>{formatMoney(item.unitPrice)}</td>
                      <td>{item.quantity}</td>
                      <td>
                        <strong>{formatMoney(item.lineTotal)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="cart-totals">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatMoney(order.subtotal)}</dd>
              </div>
              <div>
                <dt>Delivery fee</dt>
                <dd>{order.orderType !== 'delivery' ? '—' : order.deliveryFee === 0 ? 'Free' : formatMoney(order.deliveryFee)}</dd>
              </div>
              <div className="cart-totals__grand">
                <dt>Total</dt>
                <dd>{formatMoney(order.total)}</dd>
              </div>
            </dl>
            {order.note ? (
              <p className="order-note">
                <strong>Customer note:</strong> {order.note}
              </p>
            ) : null}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Customer</h2>
            </div>
            <ul className="detail-list">
              <li>
                <span>
                  <Phone size={16} />
                </span>
                <div>
                  <small>Name</small>
                  <strong>{order.customerName}</strong>
                  <em>
                    <a href={`tel:${order.customerPhone.replace(/[^\d+]/g, '')}`}>{order.customerPhone}</a>
                  </em>
                </div>
              </li>
              <li>
                <span>{order.orderType === 'delivery' ? <Truck size={16} /> : order.orderType === 'dine_in' ? <UtensilsCrossed size={16} /> : <MapPin size={16} />}</span>
                <div>
                  <small>{orderTypeLabel(order.orderType)}</small>
                  <strong>
                    {order.orderType === 'delivery'
                      ? order.address
                      : order.orderType === 'dine_in'
                        ? `Table ${order.tableNumber}`
                        : 'Customer picks up at the restaurant'}
                  </strong>
                </div>
              </li>
              <li>
                <span>
                  <Clock size={16} />
                </span>
                <div>
                  <small>Payment</small>
                  <strong>{paymentLabel(order.paymentMethod)}</strong>
                  {order.paymentRef ? <em>Transaction: {order.paymentRef}</em> : null}
                </div>
              </li>
            </ul>
          </section>
        </div>

        <aside className="stack">
          <section className="card">
            <div className="card-head">
              <h2>Update status</h2>
            </div>
            <form action={updateOrderStatus.bind(null, order.id)} className="status-form">
              <input type="hidden" name="redirectTo" value={`/admin/orders/${order.id}?updated=1`} />
              <div className="admin-field">
                <label htmlFor="order-status">Order status</label>
                <select id="order-status" name="status" defaultValue={order.status}>
                  {ORDER_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {statusLabel(value)}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="abtn abtn--primary abtn--block">
                Save status
              </button>
            </form>
            <p className="card-note">The customer tracking page refreshes automatically within 20 seconds.</p>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Timeline</h2>
            </div>
            <ul className="detail-list detail-list--plain">
              <li>
                <span>1</span>
                <div>
                  <small>Order placed</small>
                  <strong>{formatDateTime(order.createdAt)}</strong>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <small>Last update</small>
                  <strong>{formatDateTime(order.updatedAt)}</strong>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <small>Current status</small>
                  <strong>{statusLabel(order.status)}</strong>
                </div>
              </li>
            </ul>
            <Link href="/admin/orders" className="back-link">
              <ArrowLeft size={14} /> All orders
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
