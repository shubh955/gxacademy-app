import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import QuizzesTable from './QuizzesTable';

export const dynamic = 'force-dynamic';

export default async function Quizzes() {
  const u = await requireAdmin('courses');
  const [quizzes, courses] = await Promise.all([
    db.quiz.findMany({ include: { course: true, item: true, questions: { select: { id: true } }, attempts: { where: { submittedAt: { not: null } }, select: { passed: true } } }, orderBy: { title: 'asc' } }),
    db.course.findMany({ where: { deletedAt: null, type: { in: ['lecture', 'procedure', 'pathway'] } }, include: { items: { orderBy: { sortOrder: 'asc' }, select: { id: true, title: true } } }, orderBy: { title: 'asc' } }),
  ]);
  const edit = canEdit(u.role, 'courses');
  return (
    <>
      <PageHead title="Quizzes" sub="A quiz on a lecture makes its CE points structured. Quizzes can be for the whole course or for one lesson/topic." />
      <ViewOnly show={!edit} />
      <QuizzesTable canEdit={edit}
        rows={quizzes.map(q => ({
          id: q.id, title: q.title, course: q.course.title, courseId: q.courseId, item: q.item?.title || 'Whole course', questions: q.questions.length,
          attempts: q.attempts.length, passRate: q.attempts.length ? Math.round((100 * q.attempts.filter(a => a.passed).length) / q.attempts.length) + '%' : '—', passMark: q.passMark + '%',
        }))}
        courses={courses.map(c => ({ id: c.id, title: c.title, items: c.items }))} />
    </>
  );
}
