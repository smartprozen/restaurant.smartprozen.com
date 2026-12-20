import Link from 'next/link';
import { Clock, Facebook, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { CartDrawer } from '@/components/CartDrawer';
import { CartProvider } from '@/components/CartProvider';
import { StoreHeader } from '@/components/StoreHeader';
import { notFound } from 'next/navigation';
import { getSettings } from '@/lib/queries';
import { getStoreScope, isTenantUsable } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const scope = await getStoreScope();
  if (!scope || !isTenantUsable(scope.tenant)) notFound();
  const settings = getSettings(scope.tenantId);
  const deliveryFee = Number(settings.delivery_fee) || 0;
  const freeOver = Number(settings.free_delivery_over) || 0;

  return (
    <CartProvider>
      {settings.announcement ? (
        <div className="announce">
          <div className="container announce__inner">
            <span>{settings.announcement}</span>
            <span className="announce__hours">
              <Clock size={13} /> {settings.opening_hours}
            </span>
          </div>
        </div>
      ) : null}

      <StoreHeader restaurantName={settings.restaurant_name} phone={settings.phone} />

      <main className="store-main">{children}</main>

      <footer className="store-footer">
        <div className="container store-footer__grid">
          <div>
            <h3 className="store-footer__brand">{settings.restaurant_name}</h3>
            <p>{settings.about}</p>
            <div className="store-footer__social">
              {settings.facebook ? (
                <a href={settings.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                  <Facebook size={17} />
                </a>
              ) : null}
              {settings.instagram ? (
                <a href={settings.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <Instagram size={17} />
                </a>
              ) : null}
            </div>
          </div>
          <div>
            <h4>Visit us</h4>
            <p className="footer-line">
              <MapPin size={16} /> {settings.address}
            </p>
            <p className="footer-line">
              <Clock size={16} /> {settings.opening_hours}
            </p>
          </div>
          <div>
            <h4>Contact</h4>
            <p className="footer-line">
              <Phone size={16} /> <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a>
            </p>
            <p className="footer-line">
              <Mail size={16} /> <a href={`mailto:${settings.email}`}>{settings.email}</a>
            </p>
          </div>
          <div>
            <h4>Quick links</h4>
            <ul className="footer-links">
              <li>
                <Link href="/menu">Full menu</Link>
              </li>
              <li>
                <Link href="/checkout">Checkout</Link>
              </li>
              <li>
                <Link href="/track">Track your order</Link>
              </li>
              <li>
                <Link href="/admin/login">Staff login</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="container store-footer__bottom">
          <span>
            © {new Date().getFullYear()} {settings.restaurant_name}. All rights reserved.
          </span>
          <span>{settings.tagline}</span>
        </div>
      </footer>

      <CartDrawer deliveryFee={deliveryFee} freeDeliveryOver={freeOver} />
    </CartProvider>
  );
}
