// End every open session of a user (they must log in again).
import { db } from '@/lib/db';
import { handler, ok, apiAdmin, paramId } from '@/lib/api';
import { audit } from '@/lib/audit';
import { logActivity } from '@/lib/activity';
import { userInScope, assertCanManage } from '@/lib/admin/scope';

export const DELETE = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('users', true);
  const id = paramId((await ctx.params).id);
  const target = await userInScope(u, id);
  assertCanManage(u, target, 'edit');
  const r = await db.session.updateMany({ where: { userId: id, endedAt: null }, data: { endedAt: new Date(), endReason: 'admin' } });
  if (r.count) await logActivity(id, 'session_end', 'admin', u.id);
  await audit(u, 'update', 'user', id, `Ended ${r.count} session(s) of ${target.displayName}`);
  return ok({ ended: r.count });
});
