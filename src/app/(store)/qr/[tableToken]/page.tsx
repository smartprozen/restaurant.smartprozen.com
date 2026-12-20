import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, QrCode, UtensilsCrossed } from 'lucide-react';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Table ordering' };

export default async function QrTablePage({ params }: { params: Promise<{ tableToken: string }> }) {
  const { tableToken } = await params;
  const scope = await getStoreScope();
  const tenantId = scope?.tenantId ?? 1;
  const settings = getSettings(tenantId);
  const table = db
    .prepare('SELECT id, name, zone FROM dining_tables WHERE tenant_id = ? AND qr_token = ?')
    .get(tenantId, decodeURIComponent(tableToken)) as { id: number; name: string; zone: string } | undefined;
  if (!table) notFound();
  const orderingOff = scope?.tenant.status === 'suspended' || settings.is_open === '0' || settings.online_ordering === '0' || settings.storefront_mode === 'showcase';

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">
            <QrCode size={14} /> Table {table.name} · {table.zone}
          </span>
          <h1>Welcome to {settings.restaurant_name}</h1>
          <p>Order from your table. Your dishes are sent to the kitchen with your table number.</p>
        </div>
      </section>
      <section className="section section--tight">
        <div className="container">
          <div className="card" style={{ maxWidth: 620 }}>
            <h2>
              <UtensilsCrossed size={18} /> Dine-in ordering
            </h2>
            {orderingOff ? (
              <p className="alert alert--error">Table ordering is not available right now. Please ask our staff for help.</p>
            ) : (
              <p>Choose your dishes from the menu. At checkout your table number is added automatically.</p>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
              <Link href={`/menu?table=${encodeURIComponent(tableToken)}`} className="btn btn--primary">
                Browse menu <ArrowRight size={16} />
              </Link>
              <Link href={`/checkout?table=${encodeURIComponent(tableToken)}`} className="btn btn--ghost">
                Go to checkout
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
