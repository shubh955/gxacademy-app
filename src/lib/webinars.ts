// Live webinars and live courses (8.9). Attendance comes from BigMarker, matched by email.
import { db } from './db';
import { getSetting } from './settings';
import { addAward, issueCertificate, checkBadges } from './learning';
import { logActivity } from './activity';
import { sydDate } from './util';
import { WEBINAR_RULE } from './ce';
import { ApiError } from './errors';

export type WebinarStatus = 'upcoming' | 'live' | 'past';

export function webinarStatus(w: { id: number; startsAt: Date; durationMin: number }, override?: string): WebinarStatus {
  if (override && Number(override) === w.id) return 'live';
  const now = Date.now(), s = w.startsAt.getTime(), end = s + w.durationMin * 60000;
  if (now < s - 15 * 60000) return 'upcoming';
  if (now <= end) return 'live';
  return 'past';
}

const include = { speaker: true, liveCourse: true };

export async function listWebinars() {
  const [rows, override] = await Promise.all([
    db.webinar.findMany({ where: { deletedAt: null, status: 'published' }, include, orderBy: { startsAt: 'asc' } }),
    getSetting('live_override_webinar'),
  ]);
  return rows.map(w => ({ ...w, state: webinarStatus(w, override) }));
}
export async function getWebinarBySlug(slug: string) {
  const w = await db.webinar.findUnique({ where: { slug }, include });
  if (!w || w.deletedAt) return null;
  return { ...w, state: webinarStatus(w, await getSetting('live_override_webinar')) };
}
export async function listLiveCourses() {
  return db.liveCourse.findMany({ where: { status: 'published' }, include: { webinars: { where: { deletedAt: null }, orderBy: { startsAt: 'asc' } } }, orderBy: { startsAt: 'asc' } });
}

/** One attendance and one award per user per webinar. Running it again changes nothing. */
export async function recordAttendance(userId: number, webinarId: number, minutes: number, source: string) {
  const w = await db.webinar.findUnique({ where: { id: webinarId } });
  if (!w) throw new ApiError(404, 'Webinar not found.');
  const existing = await db.webinarAttendance.findUnique({ where: { webinarId_userId: { webinarId, userId } } });
  if (!existing) {
    await db.webinarAttendance.create({ data: { webinarId, userId, minutes, source, joinedAt: new Date() } });
    await logActivity(userId, 'webinar', 'webinar', webinarId, { minutes, source });
  }
  const today = sydDate();
  const eventDay = sydDate(w.startsAt);
  const earnedOn = eventDay < today ? eventDay : today;
  const award = await addAward({ userId, sourceType: 'webinar', sourceId: String(w.id), contentType: 'webinar', title: w.title,
    structured: w.points, unstructured: 0, durationSeconds: 3600, rule: WEBINAR_RULE, earnedOn });
  const cert = await issueCertificate(userId, 'webinar', String(w.id), w.title, `${w.points} Structured CPD Point${w.points === 1 ? '' : 's'}`, earnedOn);
  await checkBadges(userId);
  return { award, certificate: cert, alreadyRecorded: !!existing };
}

/**
 * BigMarker attendance sync. The demo has no BigMarker key, so it reads a sample attendee list
 * (one known learner, one unknown email). Unknown emails go to the unmatched list for an admin.
 */
export async function syncBigMarker(webinarId: number) {
  const w = await db.webinar.findUnique({ where: { id: webinarId } });
  if (!w) throw new ApiError(404, 'Webinar not found.');
  const job = await db.jobRun.create({ data: { job: 'bigmarker_sync', status: 'running', message: `Webinar ${w.id}` } });
  const sample = [
    { email: 'jess.taylor@demo-vet.com.au', name: 'Jess Taylor', minutes: 52 },
    { email: 'j.morrison@clinic-mail.example', name: 'J Morrison', minutes: 41 },
  ];
  let matched = 0, unmatched = 0;
  for (const a of sample) {
    const u = await db.user.findUnique({ where: { email: a.email.toLowerCase() } });
    if (u) { const r = await recordAttendance(u.id, w.id, a.minutes, 'bigmarker'); if (!r.alreadyRecorded) matched++; }
    else {
      const ex = await db.unmatchedAttendee.findFirst({ where: { webinarId: w.id, email: a.email } });
      if (!ex) { await db.unmatchedAttendee.create({ data: { webinarId: w.id, email: a.email, name: a.name, minutes: a.minutes } }); unmatched++; }
    }
  }
  await db.webinar.update({ where: { id: w.id }, data: { lastSyncAt: new Date() } });
  const message = `Webinar "${w.title}": ${matched} new attendance, ${unmatched} unmatched email(s). (Demo: sample BigMarker data)`;
  await db.jobRun.update({ where: { id: job.id }, data: { status: 'ok', finishedAt: new Date(), message } });
  return { matched, unmatched, message };
}

// ---- view models for cards ----
type WRow = Awaited<ReturnType<typeof listWebinars>>[number];
export function webinarVM(w: WRow | (WRow & { state: WebinarStatus })) {
  return {
    kind: 'webinar' as const, slug: w.slug, title: w.title, image: w.image, provider: w.provider,
    series: w.liveCourse ? w.liveCourse.title : 'Live webinar', speaker: w.speaker?.name || w.provider,
    startsAt: w.startsAt, endsAt: null, state: w.state,
  };
}
export function liveCourseState(lc: { startsAt: Date; endsAt: Date }): WebinarStatus {
  const now = Date.now();
  if (now < lc.startsAt.getTime()) return 'upcoming';
  if (now <= lc.endsAt.getTime()) return 'live';
  return 'past';
}
export function liveCourseVM(lc: Awaited<ReturnType<typeof listLiveCourses>>[number]) {
  return {
    kind: 'course' as const, slug: lc.slug, title: lc.title, image: lc.image, provider: lc.provider,
    series: lc.webinars.length ? `${lc.webinars.length} live lectures` : 'Two-day conference', speaker: lc.provider,
    startsAt: lc.startsAt, endsAt: lc.endsAt, state: liveCourseState(lc),
  };
}
