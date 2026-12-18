// Admin › Users › one user: read, change details/role/status, soft delete.
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { canAssignRole } from '@/lib/permissions';
import { userInScope, assertCanManage } from '@/lib/admin/scope';
import { UserUpdate } from '@/lib/admin/schemas';

type Ctx = { params: Promise<{ id: string }> };
const safe = <T extends { passwordHash?: string }>(u: T) => { const { passwordHash: _p, ...rest } = u; return rest; };

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const u = await apiAdmin('users');
  const user = await userInScope(u, paramId((await ctx.params).id));
  return ok({ user: safe(user) });
});

export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const u = await apiAdmin('users', true);
  const id = paramId((await ctx.params).id);
  const before = await userInScope(u, id);
  const b = await body(req, UserUpdate);
  assertCanManage(u, before, b.role && b.role !== before.role ? 'role' : b.status && b.status !== before.status ? 'status' : 'edit');
  if (b.role && b.role !== before.role && !canAssignRole(u.role, b.role)) throw new ApiError(403, 'Your role cannot give this role.', { role: 'Not allowed for your role' });
  if (b.email && b.email !== before.email && (await db.user.findUnique({ where: { email: b.email } }))) throw new ApiError(422, 'This email is already used.', { email: 'Already used' });
  const after = await db.user.update({ where: { id }, data: b });
  if (b.status === 'blocked' && before.status !== 'blocked') {
    // A blocked user is logged out everywhere straight away.
    await db.session.updateMany({ where: { userId: id, endedAt: null }, data: { endedAt: new Date(), endReason: 'admin' } });
  }
  const action = b.role && b.role !== before.role ? 'role' : b.status && b.status !== before.status ? (b.status === 'blocked' ? 'block' : 'unblock') : 'update';
  const summary = action === 'role' ? `Changed role of ${after.displayName}: ${before.role} → ${after.role}`
    : action === 'block' ? `Blocked ${after.displayName}` : action === 'unblock' ? `Set ${after.displayName} to ${after.status}` : `Updated user ${after.displayName}`;
  await audit(u, action, 'user', id, summary, safe(before), safe(after));
  return ok({ user: safe(after) });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const u = await apiAdmin('users', true);
  const id = paramId((await ctx.params).id);
  const before = await userInScope(u, id);
  assertCanManage(u, before, 'delete');
  await db.user.update({ where: { id }, data: { deletedAt: new Date() } });
  await db.session.updateMany({ where: { userId: id, endedAt: null }, data: { endedAt: new Date(), endReason: 'admin' } });
  await audit(u, 'delete', 'user', id, `Deleted user ${before.displayName}`, safe(before));
  return ok();
});
