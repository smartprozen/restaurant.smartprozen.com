'use client';

import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from './CartProvider';
import { formatMoney } from '@/lib/format';

export function CartDrawer({ deliveryFee, freeDeliveryOver }: { deliveryFee: number; freeDeliveryOver: number }) {
  const cart = useCart();
  if (!cart.open) return null;

  const delivery = cart.subtotal > 0 && (freeDeliveryOver <= 0 || cart.subtotal < freeDeliveryOver) ? deliveryFee : 0;
  const remaining = freeDeliveryOver > 0 ? Math.max(0, freeDeliveryOver - cart.subtotal) : 0;

  return (
    <div className="cart-layer" role="dialog" aria-modal="true" aria-label="Your cart">
      <button type="button" className="cart-overlay" aria-label="Close cart" onClick={() => cart.setOpen(false)} />
      <aside className="cart-panel">
        <header className="cart-panel__head">
          <div>
            <span className="eyebrow">Your order</span>
            <h2>
              Cart {cart.count > 0 ? <em>({cart.count})</em> : null}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => cart.setOpen(false)} aria-label="Close cart">
            <X size={20} />
          </button>
        </header>

        {cart.lines.length === 0 ? (
          <div className="cart-empty">
            <span className="cart-empty__icon">
              <ShoppingBag size={28} />
            </span>
            <h3>Your cart is empty</h3>
            <p>Browse the menu and add something tasty.</p>
            <Link href="/menu" className="btn btn--primary" onClick={() => cart.setOpen(false)}>
              Browse menu
            </Link>
          </div>
        ) : (
          <>
            <div className="cart-lines">
              {cart.lines.map((line) => (
                <div className="cart-line" key={line.id}>
                  <span className="cart-line__art" aria-hidden="true">
                    {line.image}
                  </span>
                  <div className="cart-line__info">
                    <strong>{line.name}</strong>
                    <small>{formatMoney(line.price)} each</small>
                    <div className="qty-row">
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => cart.setQty(line.id, line.quantity - 1)}
                        aria-label={`Decrease ${line.name}`}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{line.quantity}</span>
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => cart.setQty(line.id, line.quantity + 1)}
                        aria-label={`Increase ${line.name}`}
                      >
                        <Plus size={14} />
                      </button>
                      <button
                        type="button"
                        className="qty-btn qty-btn--danger"
                        onClick={() => cart.remove(line.id)}
                        aria-label={`Remove ${line.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <strong className="cart-line__total">{formatMoney(line.price * line.quantity)}</strong>
                </div>
              ))}
            </div>

            <footer className="cart-panel__foot">
              {freeDeliveryOver > 0 ? (
                <p className="cart-hint">
                  {remaining > 0 ? (
                    <>
                      Add <strong>{formatMoney(remaining)}</strong> more for free delivery.
                    </>
                  ) : (
                    <>You unlocked free delivery.</>
                  )}
                </p>
              ) : null}
              <dl className="cart-totals">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatMoney(cart.subtotal)}</dd>
                </div>
                <div>
                  <dt>Delivery (estimated)</dt>
                  <dd>{delivery === 0 ? 'Free' : formatMoney(delivery)}</dd>
                </div>
                <div className="cart-totals__grand">
                  <dt>Total</dt>
                  <dd>{formatMoney(cart.subtotal + delivery)}</dd>
                </div>
              </dl>
              <Link href="/checkout" className="btn btn--primary btn--block" onClick={() => cart.setOpen(false)}>
                Go to checkout
              </Link>
              <button type="button" className="cart-clear" onClick={() => cart.clear()}>
                Clear cart
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
