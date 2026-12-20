'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChefHat, MapPin, ShoppingBag } from 'lucide-react';
import { useCart } from './CartProvider';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/menu', label: 'Menu' },
  { href: '/track', label: 'Track order' },
];

export function StoreHeader({ restaurantName, phone }: { restaurantName: string; phone: string }) {
  const cart = useCart();
  const pathname = usePathname();

  const brandParts = restaurantName.trim().split(/\s+/);
  const first = brandParts[0] || 'Kitchen';
  const rest = brandParts.slice(1).join(' ');

  return (
    <header className="store-header">
      <div className="container store-header__inner">
        <Link href="/" className="store-brand" aria-label={`${restaurantName} home`}>
          <span className="store-brand__mark">
            <ChefHat size={22} strokeWidth={2} />
          </span>
          <span className="store-brand__name">
            {first} {rest ? <em>{rest}</em> : null}
          </span>
        </Link>

        <nav className="store-nav" aria-label="Main navigation">
          {LINKS.map((link) => {
            const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
            return (
              <Link key={link.href} href={link.href} className={active ? 'is-active' : ''}>
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="store-header__actions">
          <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="header-phone" title="Call the restaurant">
            <MapPin size={15} />
            <span>{phone}</span>
          </a>
          <button
            type="button"
            className="cart-btn"
            onClick={() => cart.setOpen(true)}
            aria-label={`Open cart with ${cart.count} items`}
          >
            <ShoppingBag size={19} />
            <span>Cart</span>
            {cart.count > 0 ? <em>{cart.count}</em> : null}
          </button>
        </div>
      </div>
    </header>
  );
}
