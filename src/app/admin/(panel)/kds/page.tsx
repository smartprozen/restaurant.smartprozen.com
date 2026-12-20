import type { Metadata } from 'next';
import { KdsBoard } from '@/components/admin/KdsBoard';
import { getAdminScope, requireFeature } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Kitchen Display' };

export default async function AdminKdsPage() {
  const scope = await getAdminScope();
  requireFeature(scope, 'kds');
  return <KdsBoard branchId={scope.branchId} />;
}
