import { NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/auth';
import { postJournal } from '@/lib/finance';
import { getAdminScope, hasFeature, isTenantUsable } from '@/lib/tenant';

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  const scope = await getAdminScope();
  return NextResponse.json({ ok: true, tenantId: scope.tenantId, branchId: scope.branchId });
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  const scope = await getAdminScope();
  if (!admin.isSuperadmin && (!isTenantUsable(scope.tenant) || !hasFeature(scope, 'finance'))) {
    return NextResponse.json({ ok: false, error: 'Finance module is not available for this workspace.' }, { status: 403 });
  }

  const keyHeader = request.headers.get('idempotency-key') || '';
  let payload: {
    idempotencyKey?: unknown;
    entryDate?: unknown;
    memo?: unknown;
    source?: unknown;
    sourceId?: unknown;
    lines?: unknown;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }
  const idempotencyKey = String(keyHeader || payload.idempotencyKey || '').trim().slice(0, 120);
  if (!idempotencyKey) return NextResponse.json({ ok: false, error: 'Idempotency key is required.' }, { status: 400 });
  if (!Array.isArray(payload.lines)) return NextResponse.json({ ok: false, error: 'lines must be an array.' }, { status: 400 });

  const lines = (payload.lines as Array<Record<string, unknown>>).map((line) => ({
    accountCode: String(line.accountCode ?? line.account ?? ''),
    debit: Number(line.debit ?? 0) || 0,
    credit: Number(line.credit ?? 0) || 0,
  }));

  try {
    const id = postJournal(scope.tenantId, scope.branchId, {
      entryDate: payload.entryDate ? String(payload.entryDate) : undefined,
      memo: String(payload.memo || 'API journal'),
      source: String(payload.source || 'api'),
      sourceId: String(payload.sourceId || ''),
      idempotencyKey,
      lines,
    });
    return NextResponse.json({ ok: true, duplicate: id === null, journalId: id, idempotencyKey });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Posting failed.' }, { status: 400 });
  }
}
