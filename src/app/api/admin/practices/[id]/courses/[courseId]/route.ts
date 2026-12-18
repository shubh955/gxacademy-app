import { db } from '@/lib/db';
import { handler, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { practiceInScope } from '@/lib/admin/scope';

export const DELETE = handler(async (_req: Request, ctx: { params: Promise<{ id: string; courseId: string }> }) => {
  const u = await apiAdmin('practices', true);
  const p = await ctx.params;
  const id = paramId(p.id), courseId = paramId(p.courseId);
  const practice = await practiceInScope(u, id);
  const row = await db.practiceCourse.findUnique({ where: { practiceId_courseId: { practiceId: id, courseId } }, include: { course: true } });
  if (!row) throw new ApiError(404, 'Not assigned.');
  await db.practiceCourse.delete({ where: { practiceId_courseId: { practiceId: id, courseId } } });
  await audit(u, 'delete', 'practice_course', `${id}:${courseId}`, `Unassigned "${row.course.title}" from ${practice.name}`, { dueOn: row.dueOn });
  return ok();
});
