// Account pages: CE dashboard extras, certificates, practice (Manage Members) data, report access and CSV rows.
// Reads the same CeAward records as reports.ts, so every screen and every export shows the same totals.
import { db } from './db';
import type { CurrentUser } from './auth';
import { canView, level } from './permissions';
import { totals, ceYearOf, ceYearRange, REPORT_FROM } from './ce';
import { userDashboard, practiceStaff, ceReport, type ReportFilter } from './reports';
import { sydDate, TYPE_LABELS, eventUrl, courseUrl } from './util';
import { ApiError } from './errors';

type U = NonNullable<CurrentUser>;

export const currentCeYear = () => ceYearOf(sydDate());
/** A safe CE year label from the address bar, or the current one. */
export const pickYear = (y?: string | null) => (y && /^\d{4}-\d{2}$/.test(y) && Number(y.slice(5)) === (Number(y.slice(0, 4)) + 1) % 100 ? y : currentCeYear());

// ------------------------------------------------------------------ CE dashboard

export type DashTab = 'academy' | 'live' | 'events' | 'total';
export const DASH_TABS: [DashTab, string][] = [['academy', 'Academy CE'], ['live', 'Academy Live'], ['events', 'Events CE'], ['total', 'Total Points']];
export const pickTab = (t?: string | null): DashTab => (DASH_TABS.some(x => x[0] === t) ? (t as DashTab) : 'academy');

/** Dashboard data plus webinar attendance details and the external entries of the chosen year. */
export async function dashboardFull(userId: number, year: string) {
  const d = await userDashboard(userId, year);
  const ids = d.live.map(l => l.webinarId).filter(Boolean);
  const att = ids.length
    ? await db.webinarAttendance.findMany({ where: { userId, webinarId: { in: ids } }, include: { webinar: { include: { liveCourse: true, speaker: true } } } })
    : [];
  const live = d.live.map(l => {
    const a = att.find(x => x.webinarId === l.webinarId);
    return { ...l, minutes: a?.minutes ?? null, url: a ? eventUrl(a.webinar.slug) : '', series: a?.webinar.liveCourse?.title || a?.webinar.provider || '' };
  });
  const r = ceYearRange(year);
  const external = d.external.filter(x => x.date >= r.from && x.date <= r.to);
  const academy = d.academy.map(a => ({ ...a, url: a.slug ? courseUrl({ type: a.courseType, slug: a.slug }) : '' }));
  const inProgress = d.inProgress.map(p => ({ ...p, url: courseUrl({ type: p.type, slug: p.slug }) }));
  return { ...d, academy, inProgress, live, external, range: r };
}

export async function dashboardCsv(userId: number, year: string, tab: DashTab) {
  if (tab === 'events') {
    const d = await dashboardFull(userId, year);
    return [['Title', 'Date', 'Venue or provider', 'Hours', 'Status', 'Certificate file']]
      .concat(d.external.map(x => [x.title, x.date, x.venue, String(x.hours), x.status, x.fileName || '']));
  }
  const src = tab === 'live' ? ['webinar'] : tab === 'academy' ? ['course', 'correction'] : ['course', 'correction', 'webinar', 'external'];
  const awards = await db.ceAward.findMany({ where: { userId, ceYear: year, sourceType: { in: src } }, orderBy: { earnedOn: 'desc' } });
  const rows: (string | number)[][] = [['Source', 'Type', 'Title', 'Structured', 'Unstructured', 'Date', 'CE year', 'Rule']];
  for (const a of awards) rows.push([a.sourceType, TYPE_LABELS[a.contentType] || a.contentType, a.title, a.structured, a.unstructured, a.earnedOn, a.ceYear, a.rule]);
  if (tab === 'total') {
    const t = totals(awards);
    rows.push([], ['Totals', '', '', '', '', '', year, ''],
      ['Academy CE', '', '', t.academyS, t.academyU, '', year, ''], ['Academy Live', '', '', t.live, 0, '', year, ''],
      ['Events CE', '', '', t.events, 0, '', year, ''], ['Total Points (structured only)', '', '', t.total, t.academyU, '', year, '']);
  }
  return rows;
}

// ------------------------------------------------------------------ certificates

/** A user's practice leader (same practice), an admin who may view users (GreenCross only when scoped) or the owner. */
export async function canSeeUser(viewer: U, ownerId: number) {
  if (viewer.id === ownerId) return true;
  if (viewer.isLeader && viewer.practice && (await db.practiceMember.findFirst({ where: { practiceId: viewer.practice.id, userId: ownerId } }))) return true;
  if (viewer.isAdmin && canView(viewer.role, 'users')) {
    if (level(viewer.role, 'users') !== 'scoped') return true;
    return !!(await db.practiceMember.findFirst({ where: { userId: ownerId, practice: { brand: 'GreenCross', deletedAt: null } } }));
  }
  return false;
}

export async function certificateFor(viewer: U, number: string) {
  const c = await db.certificate.findUnique({ where: { number }, include: { user: true } });
  if (!c || c.revokedAt || c.user.deletedAt) return null;
  if (!(await canSeeUser(viewer, c.userId))) return null;
  let kind = '', line = '', back = '/my-ce-dashboard';
  if (c.sourceType === 'course') {
    const course = await db.course.findUnique({ where: { id: Number(c.sourceId) }, include: { speakers: { include: { speaker: true }, orderBy: { sortOrder: 'asc' } } } });
    if (course) {
      const names = course.speakers.map(s => s.speaker.name).join(', ');
      line = (TYPE_LABELS[course.type] || 'Course') + (names ? ' presented by ' + names : '');
      if (!course.deletedAt) back = courseUrl(course);
    }
    kind = 'course';
  } else {
    const w = await db.webinar.findUnique({ where: { id: Number(c.sourceId) }, include: { speaker: true, liveCourse: true } });
    if (w) {
      line = [w.liveCourse?.title || w.provider, w.speaker ? 'presented by ' + w.speaker.name : ''].filter(Boolean).join(' · ');
      if (!w.deletedAt) back = eventUrl(w.slug);
    }
    kind = 'webinar';
  }
  return { number: c.number, name: c.user.displayName, title: c.title, points: c.points, issuedOn: c.issuedOn, kind, line, back, own: c.userId === viewer.id, ownerId: c.userId };
}

// ------------------------------------------------------------------ continue watching / assigned

export async function inProgressCourseIds(userId: number) {
  const rows = await db.courseProgress.findMany({
    where: { userId, completedAt: null, course: { deletedAt: null, status: 'published' } }, orderBy: { updatedAt: 'desc' }, select: { courseId: true },
  });
  return rows.map(r => r.courseId);
}
export async function assignedDue(practiceId: number) {
  const rows = await db.practiceCourse.findMany({ where: { practiceId }, select: { courseId: true, dueOn: true } });
  return Object.fromEntries(rows.map(r => [r.courseId, r.dueOn ? sydDate(r.dueOn) : null])) as Record<number, string | null>;
}

// ------------------------------------------------------------------ practice leader (Manage Members)

export function requireLeader(u: U) {
  if (!u.isLeader || !u.practice) throw new ApiError(403, 'Manage Members is only for practice leaders.');
  return u.practice;
}

/** Staff list with unstructured points too (for the CSV). */
export async function staffRows(practiceId: number, year: string) {
  const staff = await practiceStaff(practiceId, year);
  const awards = await db.ceAward.findMany({ where: { userId: { in: staff.map(s => s.id) }, ceYear: year } });
  return staff.map(s => ({ ...s, unstructured: totals(awards.filter(a => a.userId === s.id)).academyU }));
}
export async function staffCsv(practiceId: number, year: string) {
  const rows = await staffRows(practiceId, year);
  return [['Name', 'Email', 'Job title', 'Role', 'Status', 'Started', 'Completed', 'Certificates', `Structured points ${year}`, 'Unstructured', 'Last login']]
    .concat(rows.map(s => [s.name, s.email, s.jobTitle, s.isLeader ? 'Leader' : 'Staff', s.status, String(s.started), String(s.completed), String(s.certificates), String(s.points), String(s.unstructured), s.lastLogin ? sydDate(s.lastLogin) : 'Never']));
}

export async function practiceAssigned(practiceId: number, memberIds: number[]) {
  const rows = await db.practiceCourse.findMany({ where: { practiceId, course: { deletedAt: null } }, include: { course: true }, orderBy: { assignedAt: 'asc' } });
  const prog = await db.courseProgress.findMany({ where: { userId: { in: memberIds }, courseId: { in: rows.map(r => r.courseId) } } });
  return rows.map(r => ({
    courseId: r.courseId, title: r.course.title, type: r.course.type, url: courseUrl(r.course), dueOn: r.dueOn ? sydDate(r.dueOn) : null,
    progress: Object.fromEntries(memberIds.map(id => {
      const p = prog.find(x => x.userId === id && x.courseId === r.courseId);
      return [id, p ? { done: !!p.completedAt, percent: p.completedAt ? 100 : p.percent } : null];
    })) as Record<number, { done: boolean; percent: number } | null>,
  }));
}

export async function practiceInvoices(practiceId: number) {
  return db.invoice.findMany({ where: { practiceId }, orderBy: { issuedOn: 'desc' } });
}

/** One staff member, only if they are in the leader's practice. */
export async function memberDetail(practiceId: number, memberId: number, year: string) {
  const m = await db.practiceMember.findUnique({ where: { practiceId_userId: { practiceId, userId: memberId } }, include: { user: true } });
  if (!m || m.user.deletedAt) return null;
  const [prog, awards, certs, attendance] = await Promise.all([
    db.courseProgress.findMany({ where: { userId: memberId, course: { deletedAt: null } }, include: { course: true }, orderBy: { updatedAt: 'desc' } }),
    db.ceAward.findMany({ where: { userId: memberId } }),
    db.certificate.findMany({ where: { userId: memberId, revokedAt: null }, orderBy: { issuedOn: 'desc' } }),
    db.webinarAttendance.findMany({ where: { userId: memberId }, include: { webinar: true }, orderBy: { joinedAt: 'desc' } }),
  ]);
  const yearAwards = awards.filter(a => a.ceYear === year);
  const courses = prog.map(p => {
    const aw = awards.find(a => a.sourceType === 'course' && a.sourceId === String(p.courseId));
    return {
      courseId: p.courseId, title: p.course.title, type: p.course.type, url: courseUrl(p.course), done: !!p.completedAt,
      percent: p.completedAt ? 100 : p.percent, completedOn: p.completedAt ? sydDate(p.completedAt) : null,
      points: aw ? (aw.structured ? `${aw.structured} S` : aw.unstructured ? `${aw.unstructured} U` : '0') : null,
    };
  });
  return {
    user: { id: m.user.id, name: m.user.displayName, email: m.user.email, jobTitle: m.user.jobTitle, isLeader: m.isLeader, lastLoginAt: m.user.lastLoginAt },
    totals: totals(yearAwards), started: prog.length, completed: prog.filter(p => p.completedAt).length,
    courses, certificates: certs,
    webinars: attendance.map(a => ({ title: a.webinar.title, date: sydDate(a.webinar.startsAt), minutes: a.minutes, url: eventUrl(a.webinar.slug) })),
  };
}

// ------------------------------------------------------------------ GX CE report

export const REPORT_COLS: [string, string][] = [
  ['practice', 'Practice'], ['jobTitle', 'Job title'], ['structured', 'Academy structured'], ['unstructured', 'Unstructured'], ['live', 'Live'],
  ['external', 'Events'], ['total', 'Total structured'], ['completed', 'Completed'], ['lastLogin', 'Last login'],
];
export type Sheet = 'summary' | 'user' | 'course';
export const pickSheet = (s?: string | null): Sheet => (s === 'user' || s === 'course' ? s : 'summary');

/**
 * Works out what report a user may see. Admins with "reports" see all practices (GreenCross only when scoped);
 * practice leaders see their own practice only. Throws 403 otherwise.
 */
export async function reportFilterFor(u: U, q: { from?: string | null; to?: string | null; practice?: string | null }): Promise<ReportFilter & { practices: { id: number; name: string }[] }> {
  const okDate = (s?: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);
  const from = okDate(q.from), to = okDate(q.to);
  const practiceId = q.practice ? Number(q.practice) || undefined : undefined;
  if (u.isAdmin && canView(u.role, 'reports')) {
    const scoped = level(u.role, 'reports') === 'scoped';
    const practices = await db.practice.findMany({ where: { deletedAt: null, ...(scoped ? { brand: 'GreenCross' } : {}) }, orderBy: { name: 'asc' }, select: { id: true, name: true } });
    if (practiceId && !practices.some(p => p.id === practiceId)) throw new ApiError(403, 'You cannot see the report for this practice.');
    return { from, to, practiceId, scope: scoped ? 'greencross' : 'all', practices };
  }
  if (u.isLeader && u.practice) {
    if (practiceId && practiceId !== u.practice.id) throw new ApiError(403, 'You can only see the report for your own practice.');
    return { from, to, onlyPracticeId: u.practice.id, practices: [{ id: u.practice.id, name: u.practice.name }] };
  }
  throw new ApiError(403, 'You do not have access to the CE report.');
}

/** ceReport plus a few extra figures shown on the summary sheet and the average quiz score per course. */
export async function fullReport(f: ReportFilter) {
  const r = await ceReport(f);
  const ids = r.byUser.map(u => u.id);
  const from = r.summary.from, to = r.summary.to;
  const [awards, attempts, pending] = await Promise.all([
    db.ceAward.findMany({ where: { userId: { in: ids }, sourceType: 'course', earnedOn: { gte: from, lte: to } }, select: { contentType: true } }),
    db.quizAttempt.findMany({ where: { userId: { in: ids }, submittedAt: { not: null } }, select: { score: true, quiz: { select: { course: { select: { title: true, type: true } } } } } }),
    db.user.count({ where: { status: 'pending', deletedAt: null } }),
  ]);
  const video = ['lecture', 'procedure', 'pathway'];
  const extra = {
    videoCompletions: awards.filter(a => video.includes(a.contentType)).length,
    readingCompletions: awards.filter(a => !video.includes(a.contentType)).length,
    pendingSignups: pending,
  };
  const byCourse = r.byCourse.map(c => {
    const sc = attempts.filter(a => a.quiz.course.title === c.title && a.quiz.course.type === c.type).map(a => a.score);
    return { ...c, avgQuiz: sc.length ? Math.round(sc.reduce((s, x) => s + x, 0) / sc.length) : null };
  });
  return { ...r, byCourse, extra };
}
export type FullReport = Awaited<ReturnType<typeof fullReport>>;

export function summaryRows(r: FullReport): [string, string | number][] {
  const s = r.summary;
  return [
    ['From', s.from], ['To', s.to], ['Learners in report', s.users], [`Active (logged in since ${s.from})`, s.activeUsers], ['Never logged in', s.neverLoggedIn],
    ['Completed lectures, procedures and courses', r.extra.videoCompletions], ['Completed reading and podcasts', r.extra.readingCompletions],
    ['Courses with at least one completion', s.coursesWithCompletions], ['Live webinar attendances', s.webinarsAttended],
    ['Approved external CE entries', s.externalApproved], ['Academy structured points', s.structured], ['Unstructured points', s.unstructured],
    ['Live points', s.live], ['External CE points', s.external], ['Total structured points', s.total],
    ['New sign-ups waiting for approval', r.extra.pendingSignups],
  ];
}

export function reportCsv(r: FullReport, sheet: Sheet, hidden: string[] = []) {
  if (sheet === 'summary') return [['Measure', 'Value']].concat(summaryRows(r).map(x => [x[0], String(x[1])]));
  if (sheet === 'course') {
    return [['Title', 'Type', 'Started', 'Completed', 'Avg quiz score', 'Structured', 'Unstructured']]
      .concat(r.byCourse.map(c => [c.title, TYPE_LABELS[c.type] || c.type, String(c.started), String(c.completions), c.avgQuiz != null ? c.avgQuiz + '%' : '', String(c.structured), String(c.unstructured)]));
  }
  const cols = REPORT_COLS.filter(c => !hidden.includes(c[0]));
  return [['Name', 'Email', ...cols.map(c => c[1])]]
    .concat(r.byUser.map(u => [u.name, u.email, ...cols.map(c => String((u as Record<string, unknown>)[c[0]] ?? ''))]));
}

export { REPORT_FROM };
