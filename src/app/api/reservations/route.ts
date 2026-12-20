import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { normalizePhone } from '@/lib/format';
import { isTenantUsable, tenantFromRequest } from '@/lib/tenant';

export async function POST(request: Request) {
  const scope = tenantFromRequest(request);
  if (!scope) return NextResponse.json({ ok: false, error: 'Store not found.' }, { status: 404 });
  if (!isTenantUsable(scope.tenant)) {
    return NextResponse.json({ ok: false, error: 'This store is not accepting bookings right now.' }, { status: 423 });
  }

  const contentType = request.headers.get('content-type') || '';
  let data: Record<string, unknown> = {};
  let redirectTo = '/reserve';
  if (contentType.includes('application/json')) {
    try {
      data = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
    }
    if (typeof data.redirect === 'string') redirectTo = data.redirect;
  } else {
    const form = await request.formData();
    data = Object.fromEntries(form.entries());
    if (typeof data.redirect === 'string' && data.redirect.startsWith('/')) redirectTo = data.redirect;
  }

  const customerName = String(data.customerName ?? '').trim().slice(0, 80);
  const customerPhone = normalizePhone(String(data.customerPhone ?? ''));
  const reservedAt = String(data.reservedAt ?? '').trim();
  const partySize = Math.max(1, Math.min(60, Math.trunc(Number(data.partySize ?? 2)) || 2));
  const note = String(data.note ?? '').trim().slice(0, 200);

  const fail = (message: string) => {
    if (contentType.includes('application/json')) return NextResponse.json({ ok: false, error: message }, { status: 400 });
    return NextResponse.redirect(new URL(`${redirectTo}?error=${encodeURIComponent(message)}`, request.url), 303);
  };

  if (customerName.length < 2) return fail('Please enter your full name.');
  if (customerPhone.replace(/\D/g, '').length < 10) return fail('Please enter a valid phone number.');
  if (!reservedAt || Number.isNaN(Date.parse(reservedAt))) return fail('Please choose a valid date and time.');

  db.prepare(
    `INSERT INTO reservations (tenant_id, branch_id, customer_name, customer_phone, party_size, reserved_at, table_id, status, deposit, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, 'pending', 0, ?, ?)`
  ).run(scope.tenantId, scope.branchId, customerName, customerPhone, partySize, reservedAt, note, new Date().toISOString());

  if (contentType.includes('application/json')) {
    return NextResponse.json({ ok: true, message: 'Reservation request received.' });
  }
  const target = new URL(redirectTo, request.url);
  target.searchParams.set('done', '1');
  target.searchParams.set('name', customerName);
  target.searchParams.set('when', reservedAt.replace('T', ' '));
  return NextResponse.redirect(target, 303);
}
