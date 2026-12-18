// Background jobs that an admin can run by hand from Admin › Connections. Each run is saved in JobRun.
import { db } from '@/lib/db';
import { syncBigMarker } from '@/lib/webinars';
import { ceYearOf } from '@/lib/ce';
import { ApiError } from '@/lib/errors';

export const JOBS: Record<string, { label: string; help: string }> = {
  bigmarker_sync: { label: 'BigMarker attendance sync', help: 'Reads attendance for every past webinar (one run per webinar).' },
  session_cleanup: { label: 'Session clean-up', help: 'Ends sessions that are past their expiry time.' },
  ce_total_check: { label: 'CE total check', help: 'Checks that every completion, attendance and approved external entry has exactly one CE award, and that CE years are right.' },
};

async function run(job: string, fn: () => Promise<string>, failWhen?: (msg: string) => boolean) {
  const r = await db.jobRun.create({ data: { job, status: 'running' } });
  try {
    const message = await fn();
    const status = failWhen?.(message) ? 'failed' : 'ok';
    return db.jobRun.update({ where: { id: r.id }, data: { status, message, finishedAt: new Date() } });
  } catch (e) {
    return db.jobRun.update({ where: { id: r.id }, data: { status: 'failed', message: e instanceof Error ? e.message : String(e), finishedAt: new Date() } });
  }
}

export async function runJob(job: string) {
  if (job === 'bigmarker_sync') {
    const past = await db.webinar.findMany({ where: { deletedAt: null, startsAt: { lt: new Date() } } });
    const done = past.filter(w => w.startsAt.getTime() + w.durationMin * 60000 < Date.now());
    let matched = 0, unmatched = 0;
    for (const w of done) { const r = await syncBigMarker(w.id); matched += r.matched; unmatched += r.unmatched; }
    return { status: 'ok', message: `${done.length} past webinar(s) synced: ${matched} new attendance, ${unmatched} unmatched email(s).` };
  }
  if (job === 'session_cleanup') {
    return run(job, async () => {
      const r = await db.session.updateMany({ where: { endedAt: null, expiresAt: { lt: new Date() } }, data: { endedAt: new Date(), endReason: 'expired' } });
      return `${r.count} expired session(s) ended.`;
    });
  }
  if (job === 'ce_total_check') {
    return run(job, async () => {
      const problems: string[] = [];
      const [awards, completions, attendance, external] = await Promise.all([
        db.ceAward.findMany({ select: { id: true, userId: true, sourceType: true, sourceId: true, earnedOn: true, ceYear: true } }),
        db.courseProgress.findMany({ where: { completedAt: { not: null } }, select: { userId: true, courseId: true } }),
        db.webinarAttendance.findMany({ select: { userId: true, webinarId: true } }),
        db.externalCe.findMany({ select: { id: true, userId: true, status: true } }),
      ]);
      const has = new Set(awards.map(a => `${a.userId}|${a.sourceType}|${a.sourceId}`));
      const missing = (k: string) => !has.has(k);
      const c1 = completions.filter(c => missing(`${c.userId}|course|${c.courseId}`)).length;
      const c2 = attendance.filter(a => missing(`${a.userId}|webinar|${a.webinarId}`)).length;
      const c3 = external.filter(e => e.status === 'approved' && missing(`${e.userId}|external|${e.id}`)).length;
      const c4 = external.filter(e => e.status !== 'approved' && has.has(`${e.userId}|external|${e.id}`)).length;
      const c5 = awards.filter(a => ceYearOf(a.earnedOn) !== a.ceYear).length;
      if (c1) problems.push(`${c1} completion(s) without an award`);
      if (c2) problems.push(`${c2} attendance(s) without an award`);
      if (c3) problems.push(`${c3} approved external entr(y/ies) without an award`);
      if (c4) problems.push(`${c4} award(s) for external entries that are not approved`);
      if (c5) problems.push(`${c5} award(s) with the wrong CE year`);
      return problems.length ? 'Problems found: ' + problems.join('; ') + '.' : `All good: ${awards.length} awards checked against ${completions.length} completions, ${attendance.length} attendances and ${external.length} external entries.`;
    }, m => m.startsWith('Problems'));
  }
  throw new ApiError(422, 'Unknown job.', { job: 'Unknown job' });
}
