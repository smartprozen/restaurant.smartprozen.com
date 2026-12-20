'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Bike, Loader2, ShoppingBag, Store, UtensilsCrossed } from 'lucide-react';
import { useCart } from './CartProvider';
import { formatMoney } from '@/lib/format';

type CheckoutSettings = {
  deliveryFee: number;
  freeDeliveryOver: number;
  minOrder: number;
  onlineOrdering: boolean;
  phone: string;
  showcase?: boolean;
};

export function CheckoutClient({ settings }: { settings: CheckoutSettings }) {
  const cart = useCart();
  const router = useRouter();
  const [tableToken] = useState(() =>
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('table') || '' : ''
  );
  const [orderType, setOrderType] = useState<'delivery' | 'pickup' | 'dine_in'>(tableToken ? 'dine_in' : 'delivery');
  const [payment, setPayment] = useState('cash');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const subtotal = cart.subtotal;
  const delivery = orderType === 'delivery' && (settings.freeDeliveryOver <= 0 || subtotal < settings.freeDeliveryOver) ? settings.deliveryFee : 0;
  const total = subtotal + delivery;
  const belowMinimum = settings.minOrder > 0 && subtotal < settings.minOrder;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (cart.lines.length === 0) {
      setError('Your cart is empty. Add some dishes first.');
      return;
    }
    if (belowMinimum) {
      setError(`The minimum order value is ${formatMoney(settings.minOrder)}.`);
      return;
    }

    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.lines.map((line) => ({ id: line.id, qty: line.quantity })),
          customerName: String(form.get('customerName') || ''),
          customerPhone: String(form.get('customerPhone') || ''),
          orderType,
          address: String(form.get('address') || ''),
          tableNumber: String(form.get('tableNumber') || ''),
          tableToken,
          note: String(form.get('note') || ''),
          paymentMethod: payment,
          paymentRef: String(form.get('paymentRef') || ''),
        }),
      });
      const payload = (await response.json()) as { ok?: boolean; orderNumber?: string; error?: string };
      if (!response.ok || !payload.ok || !payload.orderNumber) {
        setError(payload.error || 'We could not place your order. Please try again.');
        setSubmitting(false);
        return;
      }
      cart.clear();
      router.push(`/order/${payload.orderNumber}`);
    } catch {
      setError('Network error. Please check your connection and try again.');
      setSubmitting(false);
    }
  }

  if (!cart.ready) {
    return <div className="checkout-loading">Loading your cart…</div>;
  }

  if (cart.lines.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state__icon">
          <ShoppingBag size={30} />
        </span>
        <h2>Your cart is empty</h2>
        <p>Add a few dishes from the menu to start an order.</p>
        <Link href="/menu" className="btn btn--primary">
          Browse the menu
        </Link>
      </div>
    );
  }

  return (
    <div className="checkout-layout">
      <form className="checkout-form card" onSubmit={handleSubmit}>
        <h2>Delivery details</h2>

        {!settings.onlineOrdering ? (
          <div className="alert alert--error">
            <AlertCircle size={18} /> Online ordering is closed right now. Please call us to order.
          </div>
        ) : null}

        {error ? (
          <div className="alert alert--error" role="alert">
            <AlertCircle size={18} /> {error}
          </div>
        ) : null}

        <div className="field-grid">
          <label className="field">
            <span>Full name</span>
            <input name="customerName" type="text" required minLength={2} maxLength={80} placeholder="Your name" autoComplete="name" />
          </label>
          <label className="field">
            <span>Phone number</span>
            <input name="customerPhone" type="tel" required minLength={10} maxLength={20} placeholder="+880 17xx xxxxxx" autoComplete="tel" />
          </label>
        </div>

        <fieldset className="type-picker">
          <legend>Order type</legend>
          <div className="type-picker__options">
            <button
              type="button"
              className={orderType === 'delivery' ? 'is-active' : ''}
              onClick={() => setOrderType('delivery')}
              aria-pressed={orderType === 'delivery'}
            >
              <Bike size={19} /> Delivery
            </button>
            <button
              type="button"
              className={orderType === 'pickup' ? 'is-active' : ''}
              onClick={() => setOrderType('pickup')}
              aria-pressed={orderType === 'pickup'}
            >
              <Store size={19} /> Pickup
            </button>
            <button
              type="button"
              className={orderType === 'dine_in' ? 'is-active' : ''}
              onClick={() => setOrderType('dine_in')}
              aria-pressed={orderType === 'dine_in'}
            >
              <UtensilsCrossed size={19} /> Dine in
            </button>
          </div>
        </fieldset>

        {orderType === 'delivery' ? (
          <label className="field">
            <span>Delivery address</span>
            <textarea name="address" rows={2} required minLength={8} maxLength={300} placeholder="House, road, area, city" />
          </label>
        ) : null}

        {orderType === 'dine_in' ? (
          <label className="field">
            <span>Table number</span>
            <input name="tableNumber" type="text" required maxLength={20} placeholder="For example: T-04" />
          </label>
        ) : null}

        <div className="field-grid">
          <label className="field">
            <span>Payment method</span>
            <select name="paymentMethod" value={payment} onChange={(event) => setPayment(event.target.value)}>
              <option value="cash">Cash on {orderType === 'dine_in' ? 'table' : orderType === 'pickup' ? 'pickup' : 'delivery'}</option>
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
            </select>
          </label>
          {payment !== 'cash' ? (
            <label className="field">
              <span>{payment === 'bkash' ? 'bKash' : 'Nagad'} transaction ID</span>
              <input name="paymentRef" type="text" required maxLength={40} placeholder="Send money, then enter the ID" />
            </label>
          ) : null}
        </div>

        {payment !== 'cash' ? (
          <p className="field-note">
            Send {formatMoney(total)} by {payment === 'bkash' ? 'bKash' : 'Nagad'} to {settings.phone}, then enter the
            transaction ID and submit the order.
          </p>
        ) : null}

        <label className="field">
          <span>Note for the kitchen (optional)</span>
          <textarea name="note" rows={2} maxLength={300} placeholder="Less spicy, no onion, extra sauce…" />
        </label>

        <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={submitting || belowMinimum || !settings.onlineOrdering}>
          {submitting ? (
            <>
              <Loader2 size={18} className="spin" /> Placing order…
            </>
          ) : (
            <>Place order · {formatMoney(total)}</>
          )}
        </button>
      </form>

      <aside className="checkout-summary card">
        <h2>Order summary</h2>
        <ul className="summary-lines">
          {cart.lines.map((line) => (
            <li key={line.id}>
              <span className="summary-lines__art" aria-hidden="true">
                {line.image}
              </span>
              <span className="summary-lines__name">
                {line.name} <em>× {line.quantity}</em>
              </span>
              <strong>{formatMoney(line.price * line.quantity)}</strong>
            </li>
          ))}
        </ul>
        <dl className="cart-totals">
          <div>
            <dt>Subtotal</dt>
            <dd>{formatMoney(subtotal)}</dd>
          </div>
          <div>
            <dt>Delivery</dt>
            <dd>{orderType !== 'delivery' ? '—' : delivery === 0 ? 'Free' : formatMoney(delivery)}</dd>
          </div>
          <div className="cart-totals__grand">
            <dt>Total</dt>
            <dd>{formatMoney(total)}</dd>
          </div>
        </dl>
        {belowMinimum ? (
          <p className="field-note field-note--warn">
            Minimum order is {formatMoney(settings.minOrder)}. Add {formatMoney(settings.minOrder - subtotal)} more.
          </p>
        ) : null}
        <Link href="/menu" className="back-link">
          ← Add more items
        </Link>
      </aside>
    </div>
  );
}
