import { handler, ok, apiAdmin, paramId } from '@/lib/api';
import { audit } from '@/lib/audit';
import { duplicateCourse } from '@/lib/admin/courses';

export const POST = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('courses', true);
  const id = paramId((await ctx.params).id);
  const n = await duplicateCourse(id);
  await audit(u, 'create', 'course', n.id, `Duplicated course ${id} as "${n.title}" (draft)`);
  return ok({ course: { id: n.id } }, 201);
});
