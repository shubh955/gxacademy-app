// Admin › Quizzes: list and create (for a course, or for one lesson/topic).
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { uniqueSlug } from '@/lib/admin/courses';
import { QuizCreate } from '@/lib/admin/schemas';

export const GET = handler(async () => {
  await apiAdmin('courses');
  return ok({ quizzes: await db.quiz.findMany({ include: { course: { select: { id: true, title: true } }, _count: { select: { questions: true, attempts: true } } }, orderBy: { title: 'asc' } }) });
});
export const POST = handler(async (req: Request) => {
  const u = await apiAdmin('courses', true);
  const b = await body(req, QuizCreate);
  const c = await db.course.findUnique({ where: { id: b.courseId } });
  if (!c) throw new ApiError(422, 'Course not found.', { courseId: 'Not found' });
  if (b.itemId && !(await db.courseItem.findFirst({ where: { id: b.itemId, courseId: c.id } }))) throw new ApiError(422, 'That lesson is not in this course.', { itemId: 'Not in this course' });
  if (await db.quiz.findFirst({ where: { courseId: c.id, itemId: b.itemId ?? null } })) throw new ApiError(422, b.itemId ? 'This lesson already has a quiz.' : 'This course already has a course quiz.', { itemId: 'Already has a quiz' });
  const slug = await uniqueSlug(b.title, async s => !!(await db.quiz.findUnique({ where: { slug: s } })));
  const q = await db.quiz.create({ data: { courseId: c.id, itemId: b.itemId ?? null, title: b.title, slug } });
  await audit(u, 'create', 'quiz', q.id, `Created quiz "${q.title}" for "${c.title}"`, undefined, q);
  return ok({ quiz: { id: q.id } }, 201);
});
