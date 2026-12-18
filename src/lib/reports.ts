// CE dashboard data, practice staff progress and the CE report (8.8, 8.12, 8.15).
// Everything reads ce_awards directly, so reports always equal the dashboards.
import { db } from './db';
import { totals, ceYearOf, EXCLUDED_ROLES, REPORT_FROM } from './ce';
import { sydDate } from './util';

export function ceYearsFor(dates: string[]) {
  const set = new Set(dates.map(ceYearOf));
  set.add(ceYearOf(sydDate()));
  return [...set].sort().reverse();
}

export async function userDashboard(userId: number, year: string) {
  const [awards, external, progress, attempts, certs, allAwards] = await Promise.all([
    db.ceAward.findMany({ where: { userId, ceYear: year }, orderBy: { earnedOn: 'desc' } }),
    db.externalCe.findMany({ where: { userId }, orderBy: { date: 'desc' } }),
    db.courseProgress.findMany({ where: { userId }, include: { course: true } }),
    db.quizAttempt.findMany({ where: { userId, submittedAt: { not: null } }, include: { quiz: true } }),
    db.certificate.findMany({ where: { userId, revokedAt: null } }),
    db.ceAward.findMany({ where: { userId }, select: { earnedOn: true, ceYear: true, sourceType: true, structured: true, unstructured: true } }),
  ]);
  const cert = (t: string, id: string) => certs.find(c => c.sourceType === t && c.sourceId === id) || null;
  const bestQuiz = (courseId: number) => {
    const a = attempts.filter(x => x.quiz.courseId === courseId);
    return a.length ? Math.max(...a.map(x => x.score)) : null;
  };
  const academy = awards.filter(a => a.sourceType === 'course' || a.sourceType === 'correction').map(a => {
    const cp = progress.find(p => String(p.courseId) === a.sourceId);
    return {
      id: a.id, type: a.contentType, title: a.title, slug: cp?.course.slug || '', courseType: cp?.course.type || a.contentType,
      structured: a.structured, unstructured: a.unstructured, progress: 100, quiz: cp ? bestQuiz(cp.courseId) : null,
      date: a.earnedOn, certificate: cert('course', a.sourceId)?.number || null, rule: a.rule, sourceType: a.sourceType,
    };
  });
  const inProgress = progress.filter(p => !p.completedAt && !p.course.deletedAt).map(p => ({
    courseId: p.courseId, title: p.course.title, type: p.course.type, slug: p.course.slug, progress: p.percent, quiz: bestQuiz(p.courseId), updated: sydDate(p.updatedAt),
  }));
  const live = awards.filter(a => a.sourceType === 'webinar').map(a => ({
    id: a.id, title: a.title, points: a.structured, date: a.earnedOn, certificate: cert('webinar', a.sourceId)?.number || null, webinarId: Number(a.sourceId),
  }));
  const years = ceYearsFor(allAwards.map(a => a.earnedOn));
  const byYear = years.map(y => ({ year: y, ...totals(allAwards.filter(a => a.ceYear === y)) }));
  return { year, years, totals: totals(awards), academy, inProgress, live, external, byYear };
}

export async function practiceStaff(practiceId: number, year = ceYearOf(sydDate())) {
  const members = await db.practiceMember.findMany({ where: { practiceId, user: { deletedAt: null } }, include: { user: true }, orderBy: { user: { lastName: 'asc' } } });
  const ids = members.map(m => m.userId);
  const [prog, certs, awards] = await Promise.all([
    db.courseProgress.findMany({ where: { userId: { in: ids } } }),
    db.certificate.findMany({ where: { userId: { in: ids }, revokedAt: null } }),
    db.ceAward.findMany({ where: { userId: { in: ids }, ceYear: year } }),
  ]);
  return members.map(m => ({
    id: m.userId, name: m.user.displayName, email: m.user.email, jobTitle: m.user.jobTitle, isLeader: m.isLeader, status: m.user.status,
    started: prog.filter(p => p.userId === m.userId).length,
    completed: prog.filter(p => p.userId === m.userId && p.completedAt).length,
    certificates: certs.filter(c => c.userId === m.userId).length,
    points: totals(awards.filter(a => a.userId === m.userId)).total,
    lastLogin: m.user.lastLoginAt,
  }));
}

export interface ReportFilter { from?: string; to?: string; practiceId?: number; scope?: 'all' | 'greencross'; onlyPracticeId?: number }

/** CE report: site summary, by user and by course. Admin roles are left out. Starts 1 July 2026. */
export async function ceReport(f: ReportFilter) {
  const from = f.from && f.from > REPORT_FROM ? f.from : REPORT_FROM;
  const to = f.to || sydDate();
  const userWhere: Record<string, unknown> = { deletedAt: null, role: { notIn: EXCLUDED_ROLES } };
  const practiceId = f.onlyPracticeId || f.practiceId;
  if (practiceId) userWhere.memberships = { some: { practiceId } };
  else if (f.scope === 'greencross') userWhere.memberships = { some: { practice: { brand: 'GreenCross' } } };
  const users = await db.user.findMany({ where: userWhere, include: { memberships: { include: { practice: true } } }, orderBy: { lastName: 'asc' } });
  const ids = users.map(u => u.id);
  const awards = await db.ceAward.findMany({ where: { userId: { in: ids }, earnedOn: { gte: from, lte: to } } });
  const starts = await db.courseProgress.findMany({ where: { userId: { in: ids } }, include: { course: true } });
  const attendance = await db.webinarAttendance.count({ where: { userId: { in: ids }, webinar: { startsAt: { gte: new Date(from + 'T00:00:00+10:00'), lte: new Date(to + 'T23:59:59+11:00') } } } });

  const byUser = users.map(u => {
    const a = awards.filter(x => x.userId === u.id);
    const t = totals(a);
    return {
      id: u.id, name: u.displayName, email: u.email, profession: u.profession, jobTitle: u.jobTitle,
      practice: u.memberships[0]?.practice.name || '', completed: a.filter(x => x.sourceType === 'course').length,
      structured: t.academyS, unstructured: t.academyU, live: t.live, external: t.events, total: t.total,
      lastLogin: u.lastLoginAt ? sydDate(u.lastLoginAt) : 'Never',
    };
  });
  const courseIds = [...new Set(awards.filter(a => a.sourceType === 'course').map(a => a.sourceId))];
  const byCourseMap = new Map<string, { title: string; type: string; completions: number; structured: number; unstructured: number; started: number }>();
  for (const a of awards.filter(x => x.sourceType === 'course' || x.sourceType === 'webinar')) {
    const key = a.sourceType + ':' + a.sourceId;
    const r = byCourseMap.get(key) || { title: a.title, type: a.contentType, completions: 0, structured: 0, unstructured: 0, started: 0 };
    r.completions++; r.structured += a.structured; r.unstructured += a.unstructured;
    byCourseMap.set(key, r);
  }
  for (const s of starts) {
    const key = 'course:' + s.courseId;
    const r = byCourseMap.get(key) || { title: s.course.title, type: s.course.type, completions: 0, structured: 0, unstructured: 0, started: 0 };
    r.started++; byCourseMap.set(key, r);
  }
  const byCourse = [...byCourseMap.values()].sort((a, b) => b.completions - a.completions || a.title.localeCompare(b.title));
  const t = totals(awards);
  const summary = {
    from, to, users: users.length,
    activeUsers: users.filter(u => u.lastLoginAt && sydDate(u.lastLoginAt) >= from).length,
    neverLoggedIn: users.filter(u => !u.lastLoginAt).length,
    completions: awards.filter(a => a.sourceType === 'course').length, coursesWithCompletions: courseIds.length,
    webinarsAttended: attendance, externalApproved: awards.filter(a => a.sourceType === 'external').length,
    structured: t.academyS, unstructured: t.academyU, live: t.live, external: t.events, total: t.total,
  };
  return { summary, byUser, byCourse };
}
