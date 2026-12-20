import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './db';
import { getCurrentAdmin } from './auth';
import type { Admin, TenantInfo } from './types';

export const PRIMARY_DOMAIN = 'restaurant.smartprozen.com';
export const BRANCH_COOKIE = 'restaurant_branch';
export const ROOT_DOMAIN = 'smartprozen.com';

export type TenantScope = {
  tenantId: number;
  branchId: number;
  tenant: TenantInfo;
  admin?: Admin;
  isSuperadmin?: boolean;
};

type TenantRow = {
  id: number;
  slug: string;
  name: string;
  custom_domain: string;
  plan_id: number;
  plan_code: string;
  plan_name: string;
  features: string;
  status: string;
  billing_cycle: string;
  trial_ends_at: string;
  grace_ends_at: string;
};

function mapTenant(row: TenantRow): TenantInfo {
  let features: string[] = [];
  try {
    const parsed = JSON.parse(row.features || '[]') as unknown;
    if (Array.isArray(parsed)) features = parsed.filter((f): f is string => typeof f === 'string');
  } catch {
    features = [];
  }
  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    customDomain: row.custom_domain,
    planId: Number(row.plan_id),
    planCode: row.plan_code,
    planName: row.plan_name,
    features,
    status: row.status,
    billingCycle: row.billing_cycle,
    trialEndsAt: row.trial_ends_at,
    graceEndsAt: row.grace_ends_at,
  };
}

const TENANT_SELECT = `
  SELECT t.*, p.code AS plan_code, p.name AS plan_name, p.features AS features
  FROM tenants t JOIN plans p ON p.id = t.plan_id
`;

export function normalizeHost(value: string | null | undefined): string {
  const host = String(value || '').trim().toLowerCase().split(',')[0].trim();
  return host.replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '');
}

export function getTenantById(tenantId: number): TenantInfo | null {
  const row = db.prepare(`${TENANT_SELECT} WHERE t.id = ?`).get(tenantId) as TenantRow | undefined;
  return row ? mapTenant(row) : null;
}

export function getPrimaryTenant(): TenantInfo {
  const row = db.prepare(`${TENANT_SELECT} WHERE t.id = 1`).get() as TenantRow | undefined;
  if (!row) throw new Error('Primary tenant is not provisioned');
  return mapTenant(row);
}

export function findTenantForHost(hostValue: string | null | undefined): TenantInfo | null {
  const host = normalizeHost(hostValue);
  const byDomain = db.prepare(`${TENANT_SELECT} WHERE lower(t.custom_domain) = ? AND t.custom_domain <> ''`).get(host) as TenantRow | undefined;
  if (byDomain) return mapTenant(byDomain);
  if (host.endsWith(`.${ROOT_DOMAIN}`)) {
    const sub = host.slice(0, -(ROOT_DOMAIN.length + 1));
    const bySlug = db.prepare(`${TENANT_SELECT} WHERE t.slug = ?`).get(sub) as TenantRow | undefined;
    if (bySlug) return mapTenant(bySlug);
  }
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === PRIMARY_DOMAIN) {
    return getPrimaryTenant();
  }
  return null;
}

export function defaultBranchId(tenantId: number): number {
  const row = db
    .prepare('SELECT id FROM branches WHERE tenant_id = ? AND active = 1 ORDER BY is_default DESC, id ASC LIMIT 1')
    .get(tenantId) as { id: number } | undefined;
  return row?.id ?? 1;
}

export function tenantScopeFor(tenant: TenantInfo, branchId?: number): TenantScope {
  const allowed = db.prepare('SELECT id FROM branches WHERE tenant_id = ? AND id = ?').get(tenant.id, branchId ?? 0);
  return {
    tenantId: tenant.id,
    branchId: allowed && branchId ? branchId : defaultBranchId(tenant.id),
    tenant,
  };
}

export function tenantFromRequest(request: Request): TenantScope | null {
  const tenant = findTenantForHost(request.headers.get('host'));
  if (!tenant) return null;
  const url = new URL(request.url);
  const askedBranch = Number(request.headers.get('x-branch-id') || url.searchParams.get('branchId') || 0);
  return tenantScopeFor(tenant, Number.isInteger(askedBranch) && askedBranch > 0 ? askedBranch : undefined);
}

export const getStoreScope = cache(async (): Promise<TenantScope | null> => {
  const h = await headers();
  const tenant = findTenantForHost(h.get('host'));
  return tenant ? tenantScopeFor(tenant) : null;
});

export const getAdminScope = cache(async (): Promise<TenantScope> => {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');
  const tenant = getTenantById(admin.tenantId) ?? getPrimaryTenant();
  const store = await cookies();
  const branchId = Number(store.get(BRANCH_COOKIE)?.value || 0);
  return {
    ...tenantScopeFor(tenant, Number.isInteger(branchId) && branchId > 0 ? branchId : undefined),
    admin,
    isSuperadmin: admin.isSuperadmin,
  };
});

export function hasFeature(scope: Pick<TenantScope, 'tenant' | 'isSuperadmin'>, feature: string): boolean {
  if (scope.isSuperadmin) return true;
  return scope.tenant.features.includes(feature);
}

export function requireFeature(scope: TenantScope, feature: string): void {
  if (!hasFeature(scope, feature)) redirect(`/admin?upgrade=${encodeURIComponent(feature)}`);
}

export function tenantTag(tenantId: number, resource: string): string {
  return `tenant:${tenantId}:${resource}`;
}

export function isOrderingOpen(tenant: TenantInfo): boolean {
  if (tenant.status === 'suspended') return false;
  const rows = db.prepare('SELECT key, value FROM settings WHERE tenant_id = ? AND key IN (\'is_open\', \'online_ordering\')').all(tenant.id) as Array<{ key: string; value: string }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return (map.get('is_open') ?? '1') !== '0' && (map.get('online_ordering') ?? '1') !== '0';
}

export function isTenantUsable(tenant: TenantInfo): boolean {
  if (tenant.status === 'suspended') return false;
  if (tenant.status === 'trial' && tenant.trialEndsAt && Date.parse(tenant.trialEndsAt) < Date.now() && tenant.graceEndsAt && Date.parse(tenant.graceEndsAt) < Date.now()) {
    return false;
  }
  return true;
}
