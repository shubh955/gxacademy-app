import { db } from '@/lib/db';
import { handler, ok, apiAdmin, paramId } from '@/lib/api';
import { audit } from '@/lib/audit';
import { userInScope, assertCanManage } from '@/lib/admin/scope';

export const POST = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('users', true);
  const id = paramId((await ctx.params).id);
  const before = await userInScope(u, id);
  assertCanManage(u, before, 'delete');
  await db.user.update({ where: { id }, data: { deletedAt: null } });
  await audit(u, 'restore', 'user', id, `Restored user ${before.displayName}`);
  return ok();
});
