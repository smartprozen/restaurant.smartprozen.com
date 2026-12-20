import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './db';
import type { Admin } from './types';

const COOKIE_NAME = 'restaurant_session';
const SESSION_DAYS = 7;

function secret(): string {
  return process.env.AUTH_SECRET || 'change-this-auth-secret-in-production';
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  try {
    const computed = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return computed.length === expected.length && timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

function createToken(adminId: number): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: adminId, exp: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readToken(token: string | undefined): number | null {
  if (!token) return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { uid?: number; exp?: number };
    if (!data.uid || !data.exp || data.exp < Date.now()) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export async function createSession(adminId: number): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, createToken(adminId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getCurrentAdmin(): Promise<Admin | null> {
  const store = await cookies();
  const adminId = readToken(store.get(COOKIE_NAME)?.value);
  if (!adminId) return null;
  const row = db
    .prepare('SELECT id, email, name, tenant_id AS tenantId, role, is_superadmin AS isSuperadmin, created_at AS createdAt FROM admins WHERE id = ?')
    .get(adminId) as (Omit<Admin, 'isSuperadmin'> & { isSuperadmin: number }) | undefined;
  if (!row) return null;
  return { ...row, isSuperadmin: Boolean(row.isSuperadmin) };
}

export async function requireAdmin(): Promise<Admin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}

export async function requireSuperAdmin(): Promise<Admin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');
  if (!admin.isSuperadmin) redirect('/admin');
  return admin;
}
