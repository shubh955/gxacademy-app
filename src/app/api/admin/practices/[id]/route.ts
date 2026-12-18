import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { practiceInScope, isScoped, GC_BRAND } from '@/lib/admin/scope';
import { PracticeS } from '@/lib/admin/schemas';

type Ctx = { params: Promise<{ id: string }> };
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const u = await apiAdmin('practices');
  return ok({ practice: await practiceInScope(u, paramId((await ctx.params).id)) });
});
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const u = await apiAdmin('practices', true);
  const id = paramId((await ctx.params).id);
  const before = await practiceInScope(u, id);
  const b = await body(req, PracticeS.partial());
  if (isScoped(u, 'practices') && b.brand && b.brand !== GC_BRAND) throw new ApiError(403, 'Your role can only manage GreenCross practices.', { brand: 'Must stay GreenCross' });
  const after = await db.practice.update({ where: { id }, data: { ...b, ltvId: b.ltvId === undefined ? undefined : b.ltvId || null } });
  await audit(u, 'update', 'practice', id, `Updated practice ${after.name}`, before, after);
  return ok({ practice: after });
});
export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const u = await apiAdmin('practices', true);
  const id = paramId((await ctx.params).id);
  const before = await practiceInScope(u, id);
  await db.practice.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit(u, 'delete', 'practice', id, `Deleted practice ${before.name}`, before);
  return ok();
});
