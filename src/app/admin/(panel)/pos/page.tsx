import type { Metadata } from 'next';
import { PosTerminal } from '@/components/admin/PosTerminal';
import { getMenuItems } from '@/lib/queries';
import { getAdminScope, requireFeature } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'POS Terminal' };

export default async function AdminPosPage() {
  const scope = await getAdminScope();
  requireFeature(scope, 'pos');
  const items = getMenuItems(scope.tenantId, { activeOnly: true });
  return <PosTerminal items={items} branchId={scope.branchId} />;
}
