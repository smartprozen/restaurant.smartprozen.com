import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'restaurant_order_access';
const ACCESS_DAYS = 7;

function secret(): string {
  return process.env.AUTH_SECRET || 'change-this-auth-secret-in-production';
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(`order-access:${payload}`).digest('base64url');
}

function readIds(token: string | undefined): number[] {
  if (!token) return [];
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return [];
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return [];
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { ids?: unknown; exp?: unknown };
    if (!Array.isArray(data.ids) || typeof data.exp !== 'number' || data.exp < Date.now()) return [];
    return data.ids.filter((id): id is number => Number.isInteger(id) && id > 0);
  } catch {
    return [];
  }
}

function createToken(ids: number[]): string {
  const payload = Buffer.from(
    JSON.stringify({ ids, exp: Date.now() + ACCESS_DAYS * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

// Remember which orders this browser may view after the customer places one.
export async function grantOrderAccess(orderId: number): Promise<void> {
  const store = await cookies();
  const existing = readIds(store.get(COOKIE_NAME)?.value);
  const ids = [...new Set([orderId, ...existing])].slice(0, 12);
  store.set(COOKIE_NAME, createToken(ids), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: ACCESS_DAYS * 24 * 60 * 60,
  });
}

export async function hasOrderAccess(orderId: number): Promise<boolean> {
  const store = await cookies();
  return readIds(store.get(COOKIE_NAME)?.value).includes(orderId);
}

// Compare the last 10 digits so "01711000001" and "+880 1711 000001" both match.
export function phonesMatch(first: string, second: string): boolean {
  const a = first.replace(/\D/g, '');
  const b = second.replace(/\D/g, '');
  if (a.length < 10 || b.length < 10) return false;
  return a.slice(-10) === b.slice(-10);
}
