// Learning: progress, watch tracking, reading timers, quizzes, completion, CE awards,
// certificates and badges (sections 8.4 to 8.6 and 8.11). The server decides; the browser
// only reports what was played.
import { db } from './db';
import { getCourseById, type CourseVM } from './catalog';
import { mergeRanges, coverage, WATCH_DONE, FIXED_MINUTES, ceYearOf, RULE_VERSION, pointsLabel, totals, type Range } from './ce';
import { getSetting } from './settings';
import { logActivity } from './activity';
import { sydDate, isReading, isVideoType, quizUrl } from './util';
import { ApiError } from './errors';

export type Step = {
  kind: 'item' | 'quiz'; id: number; slug: string; title: string; url: string;
  done: boolean; partial: number; locked: boolean; attempted?: boolean;
};
export type CourseState = {
  started: boolean; completed: boolean; completedOn: string | null; percent: number; steps: Step[]; next: Step | null;
  readSeconds: number; requiredSeconds: number; lastItemId: number | null;
  itemProgress: Record<number, { watched: number; position: number; done: boolean; ranges: Range[] }>;
};

async function readRequiredSeconds(type: string) {
  const scale = Math.max(1, Number(await getSetting('demo_time_scale')) || 1);
  return Math.max(3, Math.round(((FIXED_MINUTES[type] || 5) * 60) / scale));
}

/** Works out progress of one learner on one course from saved facts. */
export async function courseState(userId: number, c: CourseVM): Promise<CourseState> {
  const [ips, cp, attempts, passRequired] = await Promise.all([
    db.itemProgress.findMany({ where: { userId, itemId: { in: c.items.map(i => i.id) } } }),
    db.courseProgress.findUnique({ where: { userId_courseId: { userId, courseId: c.id } } }),
    db.quizAttempt.findMany({ where: { userId, quiz: { courseId: c.id }, submittedAt: { not: null } }, select: { quizId: true, passed: true } }),
    getSetting('quiz_pass_required'),
  ]);
  const quizDone = (qid: number) => attempts.some(a => a.quizId === qid && (a.passed || passRequired === 'false'));
  const quizTried = (qid: number) => attempts.some(a => a.quizId === qid);
  const itemProgress: CourseState['itemProgress'] = {};
  for (const p of ips) itemProgress[p.itemId] = { watched: p.watched, position: p.position, done: !!p.completedAt, ranges: JSON.parse(p.ranges || '[]') };

  const completed = !!cp?.completedAt;
  const requiredSeconds = isReading(c.type) ? await readRequiredSeconds(c.type) : 0;
  const steps: Step[] = [];
  let percent = 0;

  if (isReading(c.type)) {
    const rs = cp?.readSeconds || 0;
    percent = completed ? 100 : Math.min(99, Math.round((rs / requiredSeconds) * 100));
  } else {
    let allItemsDone = true;
    for (const it of c.items) {
      const p = itemProgress[it.id];
      const done = !!p?.done;
      if (!done) allItemsDone = false;
      steps.push({ kind: 'item', id: it.id, slug: it.slug, title: it.title, url: it.url, done, partial: done ? 0 : p?.watched || 0, locked: false });
      if (it.quiz) steps.push({ kind: 'quiz', id: it.quiz.id, slug: it.quiz.slug, title: it.quiz.title, url: quizUrl(it.quiz.slug), done: quizDone(it.quiz.id), partial: 0, locked: !done, attempted: quizTried(it.quiz.id) });
    }
    if (c.quiz) steps.push({ kind: 'quiz', id: c.quiz.id, slug: c.quiz.slug, title: c.quiz.title, url: quizUrl(c.quiz.slug), done: quizDone(c.quiz.id), partial: 0, locked: !allItemsDone, attempted: quizTried(c.quiz.id) });
    const done = steps.filter(s => s.done).length;
    const partial = steps.reduce((s, x) => s + (x.done ? 0 : x.partial), 0);
    percent = completed ? 100 : steps.length ? Math.min(99, Math.round(((done + partial) / steps.length) * 100)) : 0;
  }
  const next = steps.find(s => !s.done) || null;
  const started = !!cp || ips.length > 0 || attempts.length > 0;
  return {
    started, completed, completedOn: cp?.completedAt ? sydDate(cp.completedAt) : null, percent, steps, next,
    readSeconds: cp?.readSeconds || 0, requiredSeconds, lastItemId: cp?.lastItemId ?? null, itemProgress,
  };
}

/** Light status for many cards at once (reads the saved percent). */
export async function statusMap(userId: number, courseIds: number[]) {
  const rows = await db.courseProgress.findMany({ where: { userId, courseId: { in: courseIds } } });
  const m: Record<number, { percent: number; completed: boolean; started: boolean }> = {};
  for (const r of rows) m[r.courseId] = { percent: r.completedAt ? 100 : r.percent, completed: !!r.completedAt, started: true };
  return m;
}

async function touchCourse(userId: number, courseId: number, data: { lastItemId?: number; lastBeatAt?: Date; readSeconds?: number } = {}) {
  const existing = await db.courseProgress.findUnique({ where: { userId_courseId: { userId, courseId } } });
  if (!existing) {
    await db.courseProgress.create({ data: { userId, courseId, ...data } });
    await logActivity(userId, 'start', 'course', courseId);
  } else if (Object.keys(data).length) {
    await db.courseProgress.update({ where: { userId_courseId: { userId, courseId } }, data });
  }
}

/** Recalculate the saved percent, then complete the course if every step is done. Safe to run twice. */
export async function recompute(userId: number, courseId: number, dateOverride?: string) {
  const c = await getCourseById(courseId);
  if (!c) return { percent: 0, completed: false, award: null, certificate: null };
  const st = await courseState(userId, c);
  const complete = isReading(c.type) ? st.readSeconds >= st.requiredSeconds : !st.next && st.steps.length > 0;
  if (st.completed || !complete) {
    if (!st.completed) await db.courseProgress.updateMany({ where: { userId, courseId }, data: { percent: st.percent } });
    return { percent: st.percent, completed: st.completed, award: null, certificate: null, state: st };
  }
  const res = await completeCourse(userId, c, dateOverride);
  return { percent: 100, completed: true, award: res.award, certificate: res.certificate, newlyCompleted: true, state: st };
}

async function completeCourse(userId: number, c: CourseVM, dateOverride?: string) {
  const date = dateOverride || sydDate();
  const done = await db.$transaction(async tx => {
    const cp = await tx.courseProgress.findUnique({ where: { userId_courseId: { userId, courseId: c.id } } });
    if (cp?.completedAt) return null; // already done: no second effect
    const at = dateOverride ? new Date(dateOverride + 'T12:00:00+11:00') : new Date();
    await tx.courseProgress.upsert({
      where: { userId_courseId: { userId, courseId: c.id } },
      create: { userId, courseId: c.id, percent: 100, completedAt: at },
      update: { percent: 100, completedAt: at },
    });
    const award = await addAwardTx(tx, {
      userId, sourceType: 'course', sourceId: String(c.id), contentType: c.type, title: c.title,
      structured: c.ce.structured, unstructured: c.ce.unstructured, durationSeconds: c.ce.seconds, rule: c.ce.rule, earnedOn: date,
    });
    await tx.activityEvent.create({ data: { userId, type: 'complete', refType: 'course', refId: String(c.id), createdAt: at } });
    return award;
  });
  let certificate = null;
  if (done && isVideoType(c.type)) certificate = await issueCertificate(userId, 'course', String(c.id), c.title, c.ceLabel, date);
  if (done) await checkBadges(userId);
  return { award: done, certificate };
}

type AwardInput = {
  userId: number; sourceType: string; sourceId: string; contentType: string; title: string; structured: number; unstructured: number;
  durationSeconds: number; rule: string; earnedOn: string; createdById?: number | null; reason?: string;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function addAwardTx(tx: any, a: AwardInput) {
  const existing = await tx.ceAward.findUnique({ where: { userId_sourceType_sourceId: { userId: a.userId, sourceType: a.sourceType, sourceId: a.sourceId } } });
  if (existing) return existing; // one award per user and source
  return tx.ceAward.create({ data: { ...a, ruleVersion: RULE_VERSION, ceYear: ceYearOf(a.earnedOn) } });
}
export async function addAward(a: AwardInput) { return addAwardTx(db, a); }

export async function issueCertificate(userId: number, sourceType: string, sourceId: string, title: string, points: string, issuedOn: string) {
  const existing = await db.certificate.findUnique({ where: { userId_sourceType_sourceId: { userId, sourceType, sourceId } } });
  if (existing) return existing;
  for (let i = 0; i < 5; i++) {
    const n = (await db.certificate.count()) + 1 + i;
    const number = `GX-${issuedOn.slice(0, 4)}-${String(1040 + n).padStart(6, '0')}`;
    try { return await db.certificate.create({ data: { number, userId, sourceType, sourceId, title, points, issuedOn } }); }
    catch { /* number taken, try the next */ }
  }
  throw new Error('Could not issue certificate number');
}

// ------------------------------------------------------------------ video tracking

export async function heartbeat(userId: number, itemId: number, input: { ranges: Range[]; position: number; mediaSeconds: number }) {
  const item = await db.courseItem.findUnique({ where: { id: itemId }, include: { course: true } });
  if (!item || item.course.deletedAt) throw new ApiError(404, 'Lesson not found.');
  const prev = await db.itemProgress.findUnique({ where: { userId_itemId: { userId, itemId } } });
  const prevRanges: Range[] = prev ? JSON.parse(prev.ranges || '[]') : [];
  const merged = mergeRanges([...prevRanges, ...(input.ranges || [])]);
  const added = coverage(merged) - coverage(prevRanges);
  // Reject impossible progress, such as 20 minutes of video in one minute (allows 2x playback speed).
  const now = new Date();
  const elapsed = prev?.lastBeatAt ? (now.getTime() - prev.lastBeatAt.getTime()) / 1000 : 60;
  const media = Math.max(1, Number(input.mediaSeconds) || item.durationSeconds || 1);
  if (added * media > elapsed * 2.5 + 10) {
    return { rejected: true, message: 'Progress was more than the time spent watching, so it was not saved.', watched: prev?.watched || 0 };
  }
  const rule = await getSetting('video_completion_rule');
  const position = Math.min(1, Math.max(0, Number(input.position) || 0));
  const watched = rule === 'furthest' ? Math.max(coverage(merged), position, prev?.position || 0) : coverage(merged);
  const nowDone = !prev?.completedAt && watched >= WATCH_DONE;
  const data = { ranges: JSON.stringify(merged), watched, position, lastBeatAt: now, ...(nowDone ? { completedAt: now } : {}) };
  await db.itemProgress.upsert({ where: { userId_itemId: { userId, itemId } }, create: { userId, itemId, ...data }, update: data });
  await touchCourse(userId, item.courseId, { lastItemId: itemId, lastBeatAt: now });
  const r = await recompute(userId, item.courseId);
  return { rejected: false, watched, itemDone: !!prev?.completedAt || nowDone, position, percent: r.percent, courseCompleted: r.completed, award: r.award, certificate: r.certificate };
}

// ------------------------------------------------------------------ reading / listening timer

export async function readBeat(userId: number, courseId: number, seconds: number) {
  const c = await db.course.findUnique({ where: { id: courseId } });
  if (!c || c.deletedAt || !isReading(c.type)) throw new ApiError(404, 'Item not found.');
  const cp = await db.courseProgress.findUnique({ where: { userId_courseId: { userId, courseId } } });
  if (cp?.completedAt) return { percent: 100, courseCompleted: true, award: null };
  const now = new Date();
  // Count only time that really passed since the last beat (the server checks the browser's timer).
  const elapsed = cp?.lastBeatAt ? (now.getTime() - cp.lastBeatAt.getTime()) / 1000 : 10;
  const add = Math.max(0, Math.min(Number(seconds) || 0, elapsed + 2, 30));
  await touchCourse(userId, courseId, { readSeconds: Math.round((cp?.readSeconds || 0) + add), lastBeatAt: now });
  const r = await recompute(userId, courseId);
  return { percent: r.percent, courseCompleted: r.completed, award: r.award };
}

// ------------------------------------------------------------------ quizzes

export async function quizAccess(userId: number, quizId: number) {
  const q = await db.quiz.findUnique({ where: { id: quizId } });
  if (!q) throw new ApiError(404, 'Quiz not found.');
  const c = await getCourseById(q.courseId);
  if (!c) throw new ApiError(404, 'Quiz not found.');
  const st = await courseState(userId, c);
  const step = st.steps.find(s => s.kind === 'quiz' && s.id === quizId);
  const attempts = await db.quizAttempt.findMany({ where: { userId, quizId, submittedAt: { not: null } }, orderBy: { submittedAt: 'desc' } });
  const left = q.attemptsAllowed ? Math.max(0, q.attemptsAllowed - attempts.length) : null;
  return { quiz: q, course: c, state: st, locked: !!step?.locked, passed: attempts.some(a => a.passed), attempts, attemptsLeft: left };
}

export async function startAttempt(userId: number, quizId: number) {
  const a = await quizAccess(userId, quizId);
  if (a.locked) throw new ApiError(409, 'Finish watching the lecture before taking the quiz.');
  if (a.attemptsLeft === 0) throw new ApiError(409, 'You have used all your attempts for this quiz.');
  const att = await db.quizAttempt.create({ data: { quizId, userId } });
  const questions = await db.question.findMany({ where: { quizId }, orderBy: { sortOrder: 'asc' }, include: { answers: { orderBy: { sortOrder: 'asc' }, select: { id: true, text: true } } } });
  // Correct answers stay on the server until the attempt is submitted.
  return { attemptId: att.id, questions: questions.map(q => ({ id: q.id, text: q.text, kind: q.kind, answers: q.answers })) };
}

export async function submitAttempt(userId: number, attemptId: number, answers: Record<string, number[]>) {
  const att = await db.quizAttempt.findUnique({ where: { id: attemptId }, include: { quiz: { include: { questions: { include: { answers: true }, orderBy: { sortOrder: 'asc' } } } } } });
  if (!att || att.userId !== userId) throw new ApiError(404, 'Attempt not found.');
  if (att.submittedAt) throw new ApiError(409, 'This attempt was already submitted.');
  let right = 0;
  const results = att.quiz.questions.map(q => {
    const want = q.answers.filter(a => a.correct).map(a => a.id).sort((x, y) => x - y);
    const got = [...new Set((answers[String(q.id)] || []).map(Number))].sort((x, y) => x - y);
    const correct = want.length === got.length && want.every((v, i) => v === got[i]);
    if (correct) right++;
    return { questionId: q.id, correct, chosen: got, correctAnswerIds: want, explanation: q.explanation };
  });
  const total = att.quiz.questions.length;
  const score = total ? Math.round((right / total) * 100) : 0;
  const passed = score >= att.quiz.passMark;
  await db.quizAttempt.update({ where: { id: attemptId }, data: { submittedAt: new Date(), correct: right, total, score, passed, answers: JSON.stringify(answers) } });
  await logActivity(userId, 'quiz', 'quiz', att.quizId, { score, passed });
  await touchCourse(userId, att.quiz.courseId);
  const r = await recompute(userId, att.quiz.courseId);
  await checkBadges(userId);
  return {
    score, passed, correct: right, total, passMark: att.quiz.passMark, results,
    message: passed ? att.quiz.passMessage : att.quiz.failMessage,
    courseCompleted: r.completed, award: r.award, certificate: r.certificate,
  };
}

// ------------------------------------------------------------------ badges

export async function checkBadges(userId: number) {
  const badges = await db.badge.findMany();
  const have = new Set((await db.userBadge.findMany({ where: { userId } })).map(b => b.badgeId));
  const year = ceYearOf(sydDate());
  for (const b of badges) {
    if (have.has(b.id)) continue;
    let earned = false;
    if (b.rule === 'first_course') {
      earned = (await db.courseProgress.count({ where: { userId, completedAt: { not: null }, course: { type: { in: ['lecture', 'procedure', 'pathway'] } } } })) >= b.threshold;
    } else if (b.rule === 'quizzes_passed') {
      earned = (await db.quizAttempt.findMany({ where: { userId, passed: true }, distinct: ['quizId'], select: { quizId: true } })).length >= b.threshold;
    } else if (b.rule === 'webinar') {
      earned = (await db.webinarAttendance.count({ where: { userId } })) >= b.threshold;
    } else if (b.rule === 'structured_year') {
      const aw = await db.ceAward.findMany({ where: { userId, ceYear: year } });
      earned = totals(aw).total >= b.threshold;
    }
    if (earned) await db.userBadge.create({ data: { userId, badgeId: b.id } });
  }
}

export { pointsLabel };
