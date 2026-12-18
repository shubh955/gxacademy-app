// Sessions are stored in the database (8.1). The cookie holds a random token; the
// database holds only its hash, so a stolen database copy cannot be used to log in.
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './db';
import { randomToken, sha256, verifyPassword, hashPassword } from './password';
import { isAdminRole, canView, type Area } from './permissions';
import { logActivity } from './activity';

export const COOKIE = 'gx_session';
const SESSION_DAYS = 14;
const MAX_FAILS = 5; // per email in 15 minutes

export type CurrentUser = Awaited<ReturnType<typeof loadUser>>;

async function loadUser(userId: number) {
  const u = await db.user.findUnique({
    where: { id: userId },
    include: { memberships: { include: { practice: true } } },
  });
  if (!u || u.deletedAt) return null;
  const m = u.memberships.find(x => !x.practice.deletedAt);
  return {
    id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, displayName: u.displayName,
    role: u.role, status: u.status, jobTitle: u.jobTitle, profession: u.profession, phone: u.phone, city: u.city,
    country: u.country, avatar: u.avatar, subscriptionStatus: u.subscriptionStatus, subscriptionEndsAt: u.subscriptionEndsAt,
    lastLoginAt: u.lastLoginAt, createdAt: u.createdAt,
    practice: m ? { id: m.practice.id, name: m.practice.name, brand: m.practice.brand, isLeader: m.isLeader } : null,
    isLeader: !!m?.isLeader,
    isAdmin: isAdminRole(u.role),
  };
}

/** The signed-in user for this request, or null. */
export const getCurrentUser = cache(async () => {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({ where: { id: sha256(token) } });
  if (!s || s.endedAt || s.expiresAt < new Date()) {
    if (s && !s.endedAt) {
      await db.session.update({ where: { id: s.id }, data: { endedAt: new Date(), endReason: 'expired' } });
      await logActivity(s.userId, 'session_end');
    }
    return null;
  }
  const u = await loadUser(s.userId);
  if (!u || u.status === 'blocked') return null;
  return u;
});

/** For pages: send signed-out visitors to login and back again afterwards. */
export async function requireUser(returnTo?: string) {
  const u = await getCurrentUser();
  if (!u) redirect('/login' + (returnTo ? '?redirect_to=' + encodeURIComponent(returnTo) : ''));
  return u;
}
export async function requireAdmin(area?: Area) {
  const u = await requireUser('/admin');
  if (!u.isAdmin || (area && !canView(u.role, area))) redirect('/admin/no-access');
  return u;
}

export async function clientInfo() {
  const h = await headers();
  return { ip: (h.get('x-forwarded-for') || '').split(',')[0].trim() || 'local', userAgent: (h.get('user-agent') || '').slice(0, 250) };
}

export async function startSession(userId: number) {
  const token = randomToken();
  const info = await clientInfo();
  await db.session.create({ data: { id: sha256(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5), ...info } });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  await logActivity(userId, 'login');
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_DAYS * 86400 });
}

export async function login(emailRaw: string, password: string): Promise<{ ok: true; userId: number } | { ok: false; error: string }> {
  const email = String(emailRaw || '').trim().toLowerCase();
  const since = new Date(Date.now() - 15 * 60000);
  const fails = await db.loginAttempt.count({ where: { email, ok: false, createdAt: { gte: since } } });
  const { ip } = await clientInfo();
  if (fails >= MAX_FAILS) return { ok: false, error: 'Too many attempts. Please wait 15 minutes or reset your password.' };
  const u = await db.user.findUnique({ where: { email } });
  const check = u ? verifyPassword(password, u.passwordHash) : { ok: false, needsRehash: false };
  await db.loginAttempt.create({ data: { email, ip, ok: !!(u && check.ok) } });
  if (!u || u.deletedAt || !check.ok) return { ok: false, error: 'The email or password you entered is incorrect.' };
  if (u.status === 'pending') return { ok: false, error: 'Your registration is waiting for approval. We will email you when it is ready.' };
  if (u.status === 'blocked') return { ok: false, error: 'Your account is not active. Please contact support or check your subscription in My Account.' };
  if (check.needsRehash) await db.user.update({ where: { id: u.id }, data: { passwordHash: hashPassword(password) } });
  await startSession(u.id);
  return { ok: true, userId: u.id };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const s = await db.session.findUnique({ where: { id: sha256(token) } });
    if (s && !s.endedAt) {
      await db.session.update({ where: { id: s.id }, data: { endedAt: new Date(), endReason: 'logout' } });
      await logActivity(s.userId, 'logout');
    }
  }
  jar.delete(COOKIE);
}

/** One-time token (reset password, one-time login link). Returns the raw token; only the hash is saved. */
export async function createToken(userId: number, kind: 'reset' | 'login' | 'invite', minutes: number) {
  const token = randomToken(24);
  await db.authToken.create({ data: { userId, kind, tokenHash: sha256(token), expiresAt: new Date(Date.now() + minutes * 60000) } });
  return token;
}
export async function consumeToken(token: string, kind: string, consume = true) {
  const t = await db.authToken.findUnique({ where: { tokenHash: sha256(String(token || '')) } });
  if (!t || t.kind !== kind || t.usedAt || t.expiresAt < new Date()) return null;
  if (consume) await db.authToken.update({ where: { id: t.id }, data: { usedAt: new Date() } });
  return t;
}
/** @deprecated use consumeToken */
export const useToken = (...a: Parameters<typeof consumeToken>) => consumeToken(...a);
