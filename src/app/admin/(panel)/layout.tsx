import { AdminShell } from '@/components/admin/AdminShell';
import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/queries';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const settings = getSettings();
  const pending = db.prepare(`SELECT COUNT(*) AS count FROM orders WHERE status = 'pending'`).get() as { count: number };

  return (
    <AdminShell admin={admin} restaurantName={settings.restaurant_name} pendingCount={Number(pending.count)}>
      {children}
    </AdminShell>
  );
}
