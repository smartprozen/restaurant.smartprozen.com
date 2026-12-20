import { AdminShell } from '@/components/admin/AdminShell';
import { getSettings, getBranches } from '@/lib/queries';
import { db } from '@/lib/db';
import { getAdminScope, isTenantUsable } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const scope = await getAdminScope();
  const admin = scope.admin!;
  const settings = getSettings(scope.tenantId);
  const pending = db
    .prepare(`SELECT COUNT(*) AS count FROM orders WHERE tenant_id = ? AND branch_id = ? AND status = 'pending'`)
    .get(scope.tenantId, scope.branchId) as { count: number };
  const branches = getBranches(scope.tenantId);
  const open = settings.is_open !== '0';

  return (
    <AdminShell
      admin={admin}
      restaurantName={settings.restaurant_name}
      pendingCount={Number(pending.count)}
      features={scope.tenant.features}
      planName={scope.tenant.planName}
      tenantStatus={scope.tenant.status}
      frozen={!isTenantUsable(scope.tenant)}
      branches={branches}
      branchId={scope.branchId}
      orderingOpen={open}
      isSuperadmin={admin.isSuperadmin}
    >
      {children}
    </AdminShell>
  );
}
