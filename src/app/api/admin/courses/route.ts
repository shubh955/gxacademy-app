// Admin › Courses: list and create.
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin } from '@/lib/api';
import { audit } from '@/lib/audit';
import { saveCourse } from '@/lib/admin/courses';
import { CourseS } from '@/lib/admin/schemas';

export const GET = handler(async () => {
  await apiAdmin('courses');
  return ok({ courses: await db.course.findMany({ orderBy: { title: 'asc' }, select: { id: true, slug: true, title: true, type: true, status: true, deletedAt: true } }) });
});
export const POST = handler(async (req: Request) => {
  const u = await apiAdmin('courses', true);
  const b = await body(req, CourseS);
  const { course } = await saveCourse(b);
  await audit(u, 'create', 'course', course.id, `Created course "${course.title}" with ${b.items.length} lesson(s)`, undefined, b);
  return ok({ course: { id: course.id, slug: course.slug } }, 201);
});
