'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  Calculator,
  CalendarClock,
  ChefHat,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Power,
  ReceiptText,
  Settings,
  ShoppingCart,
  Store,
  Truck,
  UserRound,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { logoutAction, switchBranch, toggleKillSwitch } from '@/app/admin/actions';
import type { Admin, Branch } from '@/lib/types';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  badge?: boolean;
  feature?: string;
};

const NAV: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/pos', label: 'POS Terminal', icon: Store, feature: 'pos' },
  { href: '/admin/orders', label: 'Orders', icon: ClipboardList, badge: true, feature: 'orders' },
  { href: '/admin/kds', label: 'Kitchen Display', icon: ChefHat, feature: 'kds' },
  { href: '/admin/tables', label: 'Tables', icon: LayoutGrid, feature: 'tables' },
  { href: '/admin/reservations', label: 'Reservations', icon: CalendarClock, feature: 'reservations' },
  { href: '/admin/dispatch', label: 'Dispatch', icon: Truck, feature: 'dispatch' },
  { href: '/admin/menu', label: 'Menu', icon: UtensilsCrossed, feature: 'menu' },
  { href: '/admin/inventory', label: 'Inventory', icon: Boxes, feature: 'inventory' },
  { href: '/admin/suppliers', label: 'Suppliers', icon: UserRound, feature: 'suppliers' },
  { href: '/admin/purchases', label: 'Purchases', icon: ShoppingCart, feature: 'purchases' },
  { href: '/admin/expenses', label: 'Expenses', icon: Wallet, feature: 'expenses' },
  { href: '/admin/customers', label: 'Customers', icon: Users, feature: 'customers' },
  { href: '/admin/employees', label: 'Employees', icon: Users, feature: 'employees' },
  { href: '/admin/payroll', label: 'Payroll', icon: ReceiptText, feature: 'payroll' },
  { href: '/admin/finance', label: 'Finance', icon: Calculator, feature: 'finance' },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3, feature: 'reports' },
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
  features,
  planName,
  tenantStatus,
  frozen,
  branches,
  branchId,
  orderingOpen,
  isSuperadmin,
  children,
}: {
  admin: Admin;
  restaurantName: string;
  pendingCount: number;
  features: string[];
  planName: string;
  tenantStatus: string;
  frozen: boolean;
  branches: Branch[];
  branchId: number;
  orderingOpen: boolean;
  isSuperadmin: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const visibleNav = NAV.filter((item) => !item.feature || isSuperadmin || features.includes(item.feature));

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
    visibleNav
      .filter((item) => (item.exact ? pathname === item.href : pathname.startsWith(item.href)))
      .sort((a, b) => b.href.length - a.href.length)[0] || visibleNav[0];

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
          <span className="admin-nav__label">Workspace · {planName}</span>
          {visibleNav.map((item) => {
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
          {isSuperadmin ? (
            <>
              <span className="admin-nav__label">Platform</span>
              <Link href="/superadmin/tenants" className="admin-nav__link">
                <LayoutGrid size={17} strokeWidth={1.9} />
                <span>Super Admin</span>
              </Link>
            </>
          ) : null}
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
              <ReceiptText size={15} /> / {activeItem?.label ?? 'Overview'}
            </span>
          </div>
          <div className="admin-topbar__right" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {branches.length > 1 ? (
              <form action={switchBranch} style={{ display: 'inline-flex' }}>
                <input type="hidden" name="redirectTo" value={pathname} />
                <select name="branchId" defaultValue={branchId} className="abtn abtn--ghost abtn--sm" aria-label="Branch">
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="abtn abtn--ghost abtn--sm">
                  Switch
                </button>
              </form>
            ) : null}
            <form action={toggleKillSwitch} style={{ display: 'inline-flex' }}>
              <input type="hidden" name="value" value={orderingOpen ? '0' : '1'} />
              <input type="hidden" name="redirectTo" value={pathname} />
              <button type="submit" className={`abtn abtn--sm ${orderingOpen ? 'abtn--ghost' : 'abtn--primary'}`}>
                <Power size={14} /> {orderingOpen ? 'Ordering ON' : 'Ordering OFF'}
              </button>
            </form>
            <a href="/" target="_blank" rel="noopener noreferrer" className="abtn abtn--ghost abtn--sm">
              Storefront <ExternalLink size={14} />
            </a>
          </div>
        </header>

        {frozen ? (
          <div className="flash flash--error" style={{ margin: '16px 24px 0' }}>
            This workspace is {tenantStatus}. Changes are frozen. Contact platform support to reactivate it.
          </div>
        ) : null}

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
