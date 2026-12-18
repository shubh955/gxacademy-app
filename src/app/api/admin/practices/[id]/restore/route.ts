import { db } from '@/lib/db';
import { handler, ok, apiAdmin, paramId } from '@/lib/api';
import { audit } from '@/lib/audit';
import { practiceInScope } from '@/lib/admin/scope';

export const POST = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('practices', true);
  const id = paramId((await ctx.params).id);
  const p = await practiceInScope(u, id);
  await db.practice.update({ where: { id }, data: { deletedAt: null } });
  await audit(u, 'restore', 'practice', id, `Restored practice ${p.name}`);
  return ok();
});
