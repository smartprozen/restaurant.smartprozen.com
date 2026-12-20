import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getCurrentAdmin } from '@/lib/auth';
import { getSetting, saveSetting } from '@/lib/queries';
import { getTenantById, hasFeature, tenantScopeFor } from '@/lib/tenant';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tenant = getTenantById(Number(url.searchParams.get('tenantId') || 1)) ?? getTenantById(1);
  return NextResponse.json({ ok: true, mode: getSetting('storefront_mode', tenant?.id ?? 1) });
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  const tenant = getTenantById(admin.tenantId);
  if (!tenant) return NextResponse.json({ ok: false, error: 'Tenant not found' }, { status: 404 });
  const scope = tenantScopeFor(tenant);
  if (!admin.isSuperadmin && !hasFeature(scope, 'storefront')) {
    return NextResponse.json({ ok: false, error: 'Feature not in plan.' }, { status: 403 });
  }
  let payload: { mode?: unknown };
  try {
    payload = (await request.json()) as { mode?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  const mode = String(payload.mode || '') === 'showcase' ? 'showcase' : 'transactional';
  saveSetting(tenant.id, 'storefront_mode', mode);
  revalidatePath('/', 'page');
  revalidatePath('/menu', 'page');
  revalidatePath('/checkout', 'page');
  revalidatePath('/admin', 'layout');
  const tags = [`tenant:${tenant.id}:storefront`, `tenant:${tenant.id}:menu`];
  return NextResponse.json({ ok: true, mode, revalidated: tags });
}
