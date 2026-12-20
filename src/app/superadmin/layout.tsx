import Link from 'next/link';
import { requireSuperAdmin } from '@/lib/auth';
import '@/app/admin/admin.css';

export const dynamic = 'force-dynamic';

const LINKS = [
  { href: '/superadmin/tenants', label: 'Tenants & Domains' },
  { href: '/superadmin/plans', label: 'Plans & Feature Flags' },
  { href: '/superadmin/usage', label: 'Usage & Health' },
];

export default async function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireSuperAdmin();
  return (
    <div style={{ minHeight: '100vh', background: '#f6f2eb' }}>
      <header className="admin-topbar" style={{ padding: '14px 24px', display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <Link href="/superadmin/tenants" className="admin-brand">
          <span className="admin-brand__mark">SP</span>
          <span className="admin-brand__word">SmartProZen Platform</span>
        </Link>
        <nav style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="abtn abtn--ghost abtn--sm">
              {link.label}
            </Link>
          ))}
        </nav>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}>
          <small>
            {admin.name} ({admin.email})
          </small>
          <Link href="/admin" className="abtn abtn--ghost abtn--sm">
            My workspace
          </Link>
        </div>
      </header>
      <main className="admin-content" style={{ maxWidth: 1280, margin: '0 auto', padding: 24 }}>
        {children}
      </main>
    </div>
  );
}
