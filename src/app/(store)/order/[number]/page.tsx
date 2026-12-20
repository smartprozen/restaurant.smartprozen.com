import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check, Clock, MapPin, Phone, Truck, XCircle } from 'lucide-react';
import { AutoRefresh } from '@/components/AutoRefresh';
import {
  formatDateTime,
  formatMoney,
  orderTypeLabel,
  paymentLabel,
  statusLabel,
} from '@/lib/format';
import { getOrderByNumber, getOrderItems, getSettings } from '@/lib/queries';
import type { Order } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order status',
};

function stepsFor(order: Order): Array<{ key: string; label: string }> {
  if (order.orderType === 'delivery') {
    return [
      { key: 'pending', label: 'Order placed' },
      { key: 'confirmed', label: 'Confirmed' },
      { key: 'preparing', label: 'Preparing' },
      { key: 'ready', label: 'Packed' },
      { key: 'out_for_delivery', label: 'On the way' },
      { key: 'completed', label: 'Delivered' },
    ];
  }
  return [
    { key: 'pending', label: 'Order placed' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'preparing', label: 'Preparing' },
    { key: 'ready', label: order.orderType === 'dine_in' ? 'Served' : 'Ready for pickup' },
    { key: 'completed', label: order.orderType === 'dine_in' ? 'Completed' : 'Picked up' },
  ];
}

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const order = getOrderByNumber(decodeURIComponent(number));
  if (!order) notFound();

  const items = getOrderItems(order.id);
  const settings = getSettings();
  const steps = stepsFor(order);
  const currentIndex = steps.findIndex((step) => step.key === order.status);
  const cancelled = order.status === 'cancelled';
  const finished = order.status === 'completed' || cancelled;

  return (
    <>
      <section className="page-hero page-hero--order">
        <div className="container">
          <span className="eyebrow">Order {order.orderNumber}</span>
          <h1>
            {cancelled ? 'This order was cancelled' : order.status === 'completed' ? 'Thank you for your order!' : 'We are on it.'}
          </h1>
          <p>
            Placed on {formatDateTime(order.createdAt)} · {orderTypeLabel(order.orderType)} ·{' '}
            {paymentLabel(order.paymentMethod)}
            {order.paymentRef ? ` (${order.paymentRef})` : ''}
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container order-layout">
          <div className="order-main">
            <div className="card order-status-card">
              <div className="order-status-head">
                <div>
                  <small>Current status</small>
                  <strong className={`status-pill status-pill--${order.status}`}>{statusLabel(order.status)}</strong>
                </div>
                <AutoRefresh active={!finished} />
                {!finished ? <span className="live-note">Updates automatically</span> : null}
              </div>

              {cancelled ? (
                <div className="alert alert--error">
                  <XCircle size={18} /> This order was cancelled. Please contact us if you need help.
                </div>
              ) : (
                <ol className="timeline">
                  {steps.map((step, index) => {
                    const done = currentIndex >= index;
                    const current = currentIndex === index;
                    return (
                      <li key={step.key} className={`${done ? 'is-done' : ''} ${current ? 'is-current' : ''}`}>
                        <span className="timeline__dot">{done ? <Check size={13} /> : null}</span>
                        <span className="timeline__label">{step.label}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            <div className="card">
              <h2>Your items</h2>
              <ul className="order-items">
                {items.map((item) => (
                  <li key={item.id}>
                    <span className="order-items__art" aria-hidden="true">
                      {item.image}
                    </span>
                    <span className="order-items__name">
                      {item.name} <em>× {item.quantity}</em>
                    </span>
                    <strong>{formatMoney(item.lineTotal)}</strong>
                  </li>
                ))}
              </ul>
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
                  <strong>Kitchen note:</strong> {order.note}
                </p>
              ) : null}
            </div>
          </div>

          <aside className="order-side">
            <div className="card">
              <h2>Details</h2>
              <ul className="detail-list">
                <li>
                  <span>
                    <Phone size={16} />
                  </span>
                  <div>
                    <small>Name and phone</small>
                    <strong>{order.customerName}</strong>
                    <em>{order.customerPhone}</em>
                  </div>
                </li>
                <li>
                  <span>
                    {order.orderType === 'delivery' ? <Truck size={16} /> : <MapPin size={16} />}
                  </span>
                  <div>
                    <small>{orderTypeLabel(order.orderType)}</small>
                    <strong>
                      {order.orderType === 'delivery'
                        ? order.address
                        : order.orderType === 'dine_in'
                          ? `Table ${order.tableNumber}`
                          : 'Pickup at the restaurant'}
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
                    {order.paymentRef ? <em>Ref: {order.paymentRef}</em> : null}
                  </div>
                </li>
              </ul>
              {order.orderType === 'delivery' ? (
                <p className="order-address">{settings.address}</p>
              ) : null}
            </div>

            <div className="card card--cta">
              <span className="eyebrow">Need something?</span>
              <h3>Call {settings.phone}</h3>
              <p>Our team can add items or answer any question about your order.</p>
              <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`} className="btn btn--primary btn--block">
                <Phone size={16} /> Call the restaurant
              </a>
              <Link href="/menu" className="back-link">
                Order something else <ArrowRight size={14} />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
