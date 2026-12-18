import { db } from '@/lib/db';
import { handler, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';

export const POST = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('webinars', true);
  const id = paramId((await ctx.params).id);
  const w = await db.webinar.findUnique({ where: { id } });
  if (!w) throw new ApiError(404, 'Webinar not found.');
  await db.webinar.update({ where: { id }, data: { deletedAt: null } });
  await audit(u, 'restore', 'webinar', id, `Restored webinar "${w.title}"`);
  return ok();
});
