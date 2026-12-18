// Admin › Courses › one course: read, save (details + lessons), soft delete.
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { saveCourse } from '@/lib/admin/courses';
import { CourseS } from '@/lib/admin/schemas';

type Ctx = { params: Promise<{ id: string }> };
const full = (id: number) => db.course.findUnique({ where: { id }, include: { items: { orderBy: { sortOrder: 'asc' } }, categories: true, speakers: { orderBy: { sortOrder: 'asc' } }, files: true, quizzes: true } });

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  await apiAdmin('courses');
  const c = await full(paramId((await ctx.params).id));
  if (!c) throw new ApiError(404, 'Course not found.');
  return ok({ course: c });
});
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const u = await apiAdmin('courses', true);
  const id = paramId((await ctx.params).id);
  const before = await full(id);
  if (!before) throw new ApiError(404, 'Course not found.');
  const b = await body(req, CourseS);
  const { course, removedItems } = await saveCourse(b, id);
  await audit(u, 'update', 'course', id, `Updated course "${course.title}"${removedItems ? ` (removed ${removedItems} lesson(s))` : ''}`, before, await full(id));
  return ok({ course: { id, slug: course.slug } });
});
export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const u = await apiAdmin('courses', true);
  const id = paramId((await ctx.params).id);
  const c = await db.course.findUnique({ where: { id } });
  if (!c) throw new ApiError(404, 'Course not found.');
  await db.course.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit(u, 'delete', 'course', id, `Deleted course "${c.title}"`, c);
  return ok();
});
