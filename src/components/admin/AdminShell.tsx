'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  ChefHat,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { logoutAction } from '@/app/admin/actions';
import type { Admin } from '@/lib/types';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  badge?: boolean;
};

const NAV: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/orders', label: 'Orders', icon: ClipboardList, badge: true },
  { href: '/admin/menu', label: 'Menu', icon: UtensilsCrossed },
  { href: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { href: '/admin/suppliers', label: 'Suppliers', icon: Truck },
  { href: '/admin/purchases', label: 'Purchases', icon: ShoppingCart },
  { href: '/admin/expenses', label: 'Expenses', icon: Wallet },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AdminShell({
  admin,
  restaurantName,
  pendingCount,
  children,
}: {
  admin: Admin;
  restaurantName: string;
  pendingCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const activeItem =
    NAV.filter((item) => (item.exact ? pathname === item.href : pathname.startsWith(item.href))).sort(
      (a, b) => b.href.length - a.href.length
    )[0] || NAV[0];

  return (
    <div className="admin-shell">
      <aside id="admin-sidebar" className={`admin-sidebar ${open ? 'is-open' : ''}`} aria-label="Admin sidebar">
        <div className="admin-sidebar__head">
          <Link href="/admin" className="admin-brand">
            <span className="admin-brand__mark">
              <ChefHat size={20} strokeWidth={2.1} />
            </span>
            <span className="admin-brand__word">{restaurantName}</span>
          </Link>
          <button
            type="button"
            className="admin-sidebar__close"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          <span className="admin-nav__label">Workspace</span>
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-nav__link ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={17} strokeWidth={1.9} />
                <span>{item.label}</span>
                {item.badge && pendingCount > 0 ? <em className="admin-nav__badge">{pendingCount}</em> : null}
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar__bottom">
          <a href="/" target="_blank" rel="noopener noreferrer" className="admin-view-site">
            <ExternalLink size={15} /> View storefront
          </a>
          <div className="admin-user">
            <span className="admin-user__avatar">{initialsOf(admin.name)}</span>
            <div className="admin-user__meta">
              <strong>{admin.name}</strong>
              <small>{admin.email}</small>
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="admin-signout">
              <LogOut size={15} /> Sign out
            </button>
          </form>
        </div>
      </aside>

      {open ? (
        <button type="button" className="admin-overlay" aria-label="Close menu" onClick={() => setOpen(false)} />
      ) : null}

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button
              type="button"
              className="admin-menu-btn"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="admin-sidebar"
            >
              <Menu size={21} />
            </button>
            <span className="admin-topbar__crumb">
              <ReceiptText size={15} /> / {activeItem.label}
            </span>
          </div>
          <div className="admin-topbar__right">
            <a href="/" target="_blank" rel="noopener noreferrer" className="abtn abtn--ghost abtn--sm">
              Storefront <ExternalLink size={14} />
            </a>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
