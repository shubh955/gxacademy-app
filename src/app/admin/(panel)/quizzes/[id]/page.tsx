import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { fmtDateTime, quizUrl } from '@/lib/util';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import QuizEditor from './QuizEditor';

export const dynamic = 'force-dynamic';

export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireAdmin('courses');
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const q = await db.quiz.findUnique({
    where: { id },
    include: {
      course: { include: { items: { orderBy: { sortOrder: 'asc' }, select: { id: true, title: true } } } },
      questions: { orderBy: { sortOrder: 'asc' }, include: { answers: { orderBy: { sortOrder: 'asc' } } } },
      attempts: { where: { submittedAt: { not: null } }, include: { user: { select: { id: true, displayName: true, email: true } } }, orderBy: { submittedAt: 'desc' } },
    },
  });
  if (!q) notFound();
  const edit = canEdit(u.role, 'courses');
  return (
    <>
      <PageHead title={q.title} back={{ href: '/admin/quizzes', label: 'Quizzes' }} sub={<>Course: <a href={`/admin/courses/${q.courseId}`}>{q.course.title}</a> · <a href={quizUrl(q.slug)} target="_blank">{quizUrl(q.slug)}</a></>} />
      <ViewOnly show={!edit} />
      <QuizEditor canEdit={edit} quiz={{
        id: q.id, title: q.title, passMark: q.passMark, attemptsAllowed: q.attemptsAllowed, passMessage: q.passMessage, failMessage: q.failMessage, itemId: q.itemId,
        questions: q.questions.map(x => ({ id: x.id, text: x.text, kind: x.kind, explanation: x.explanation, answers: x.answers.map(a => ({ id: a.id, text: a.text, correct: a.correct })) })),
      }} items={q.course.items} attempts={q.attempts.map(a => ({ id: a.id, userId: a.user.id, user: a.user.displayName, email: a.user.email, score: a.score, correct: `${a.correct}/${a.total}`, passed: a.passed ? 'Passed' : 'Not passed', date: fmtDateTime(a.submittedAt), dateSort: a.submittedAt!.toISOString() }))} />
    </>
  );
}
