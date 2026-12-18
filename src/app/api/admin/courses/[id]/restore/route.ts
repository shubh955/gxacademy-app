import { db } from '@/lib/db';
import { handler, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';

export const POST = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('courses', true);
  const id = paramId((await ctx.params).id);
  const c = await db.course.findUnique({ where: { id } });
  if (!c) throw new ApiError(404, 'Course not found.');
  await db.course.update({ where: { id }, data: { deletedAt: null } });
  await audit(u, 'restore', 'course', id, `Restored course "${c.title}"`);
  return ok();
});
