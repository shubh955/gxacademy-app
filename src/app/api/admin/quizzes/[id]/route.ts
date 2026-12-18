// Admin › Quizzes › one quiz: read, save settings + questions + answers, delete.
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { QuizS } from '@/lib/admin/schemas';

type Ctx = { params: Promise<{ id: string }> };
const load = (id: number) => db.quiz.findUnique({ where: { id }, include: { questions: { orderBy: { sortOrder: 'asc' }, include: { answers: { orderBy: { sortOrder: 'asc' } } } } } });

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  await apiAdmin('courses');
  const q = await load(paramId((await ctx.params).id));
  if (!q) throw new ApiError(404, 'Quiz not found.');
  return ok({ quiz: q });
});

export const PUT = handler(async (req: Request, ctx: Ctx) => {
  const u = await apiAdmin('courses', true);
  const id = paramId((await ctx.params).id);
  const before = await load(id);
  if (!before) throw new ApiError(404, 'Quiz not found.');
  const b = await body(req, QuizS);
  if (b.itemId && !(await db.courseItem.findFirst({ where: { id: b.itemId, courseId: before.courseId } }))) throw new ApiError(422, 'That lesson is not in this course.', { itemId: 'Not in this course' });
  // Ids sent back must belong to this quiz (no editing someone else's questions).
  const qIds = new Map(before.questions.map(q => [q.id, new Set(q.answers.map(a => a.id))]));
  b.questions.forEach((q, i) => {
    if (q.id && !qIds.has(q.id)) throw new ApiError(422, 'Unknown question.', { [`questions.${i}`]: 'Unknown question' });
    q.answers.forEach(a => { if (a.id && (!q.id || !qIds.get(q.id)!.has(a.id))) throw new ApiError(422, 'Unknown answer.', { [`questions.${i}.answers`]: 'Unknown answer' }); });
  });
  await db.$transaction(async tx => {
    await tx.quiz.update({ where: { id }, data: { title: b.title, passMark: b.passMark, attemptsAllowed: b.attemptsAllowed, passMessage: b.passMessage, failMessage: b.failMessage, ...(b.itemId !== undefined ? { itemId: b.itemId } : {}) } });
    const keepQ = new Set(b.questions.filter(q => q.id).map(q => q.id!));
    await tx.question.deleteMany({ where: { quizId: id, id: { notIn: [...keepQ] } } });
    for (let i = 0; i < b.questions.length; i++) {
      const q = b.questions[i];
      const data = { text: q.text, kind: q.kind, explanation: q.explanation, sortOrder: i };
      const qid = q.id ? (await tx.question.update({ where: { id: q.id }, data })).id : (await tx.question.create({ data: { ...data, quizId: id } })).id;
      const keepA = new Set(q.answers.filter(a => a.id).map(a => a.id!));
      await tx.answer.deleteMany({ where: { questionId: qid, id: { notIn: [...keepA] } } });
      for (let j = 0; j < q.answers.length; j++) {
        const a = q.answers[j];
        const ad = { text: a.text, correct: a.correct, sortOrder: j };
        if (a.id) await tx.answer.update({ where: { id: a.id }, data: ad });
        else await tx.answer.create({ data: { ...ad, questionId: qid } });
      }
    }
  });
  const after = await load(id);
  await audit(u, 'update', 'quiz', id, `Updated quiz "${b.title}" (${b.questions.length} question(s))`, before, after);
  return ok({ quiz: after });
});

export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const u = await apiAdmin('courses', true);
  const id = paramId((await ctx.params).id);
  const q = await db.quiz.findUnique({ where: { id }, include: { _count: { select: { attempts: true } } } });
  if (!q) throw new ApiError(404, 'Quiz not found.');
  if (q._count.attempts) throw new ApiError(422, `This quiz has ${q._count.attempts} attempt(s), so it cannot be deleted. Learners' results must be kept.`);
  await db.quiz.delete({ where: { id } });
  await audit(u, 'delete', 'quiz', id, `Deleted quiz "${q.title}"`, q);
  return ok();
});
