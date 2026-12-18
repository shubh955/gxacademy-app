// Admin data scope. 'scoped' roles (GreenCross Admin) only see users who belong to a
// GreenCross practice, and those practices. Every admin route and page uses these helpers
// so the rule lives in one place.
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { level, isAdminRole, type Area } from '@/lib/permissions';
import { ApiError } from '@/lib/errors';

export const GC_BRAND = 'GreenCross';
export type Actor = { id: number; role: string; displayName: string };

export const isScoped = (u: Actor, area: Area = 'users') => level(u.role, area) === 'scoped';
export const isFull = (u: Actor, area: Area) => level(u.role, area) === 'full';

/** Prisma filter: users this admin may see. */
export function userScope(u: Actor, area: Area = 'users'): Prisma.UserWhereInput {
  return isScoped(u, area) ? { memberships: { some: { practice: { brand: GC_BRAND, deletedAt: null } } } } : {};
}
/** Prisma filter: practices this admin may see. */
export function practiceScope(u: Actor): Prisma.PracticeWhereInput {
  return isScoped(u, 'practices') ? { brand: GC_BRAND } : {};
}

export async function userInScope(u: Actor, userId: number, area: Area = 'users') {
  const x = await db.user.findFirst({ where: { id: userId, ...userScope(u, area) } });
  if (!x) throw new ApiError(404, 'User not found.');
  return x;
}
export async function practiceInScope(u: Actor, id: number) {
  const p = await db.practice.findFirst({ where: { id, ...practiceScope(u) } });
  if (!p) throw new ApiError(404, 'Practice not found.');
  return p;
}

/**
 * Can this admin change this user at all? Only roles with 'full' on users may change admin
 * accounts, only a WEQ Admin may change a WEQ Admin, and nobody may lock themselves out.
 */
export function assertCanManage(actor: Actor, target: { id: number; role: string }, what: 'edit' | 'role' | 'status' | 'delete' = 'edit') {
  if (isAdminRole(target.role) && !isFull(actor, 'users')) throw new ApiError(403, 'Your role cannot change admin accounts.');
  if (target.role === 'weq_admin' && actor.role !== 'weq_admin') throw new ApiError(403, 'Only a WEQ Admin can change a WEQ Admin account.');
  if (target.id === actor.id && what !== 'edit') throw new ApiError(403, 'You cannot change your own role, status or account from here.');
}
