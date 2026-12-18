// Assign a course to every member of a practice (optional due date).
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { practiceInScope } from '@/lib/admin/scope';

const S = z.object({ courseId: z.coerce.number().int().positive('Choose a course'), dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').or(z.literal('')).optional() });
export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('practices', true);
  const id = paramId((await ctx.params).id);
  const p = await practiceInScope(u, id);
  const b = await body(req, S);
  const c = await db.course.findFirst({ where: { id: b.courseId, deletedAt: null } });
  if (!c) throw new ApiError(404, 'Course not found.', { courseId: 'Not found' });
  const dueOn = b.dueOn ? new Date(b.dueOn + 'T23:59:00+10:00') : null;
  await db.practiceCourse.upsert({ where: { practiceId_courseId: { practiceId: id, courseId: c.id } }, create: { practiceId: id, courseId: c.id, dueOn }, update: { dueOn } });
  await audit(u, 'create', 'practice_course', `${id}:${c.id}`, `Assigned "${c.title}" to ${p.name}${b.dueOn ? ' (due ' + b.dueOn + ')' : ''}`);
  return ok({ ok: true }, 201);
});
