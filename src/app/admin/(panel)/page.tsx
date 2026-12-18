// Admin dashboard: key numbers, recent activity and quick links.
import Link from 'next/link';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canView, canEdit, level } from '@/lib/permissions';
import { ceYearOf, ceYearRange, ceYearDisplay } from '@/lib/ce';
import { sydDate, fmtDateTime, ROLE_NAMES } from '@/lib/util';
import { userScope } from '@/lib/admin/scope';
import { PageHead, Card, Kpi } from '@/components/admin/Page';

export const dynamic = 'force-dynamic';

const EVENT_LABELS: Record<string, string> = {
  login: 'Logged in', logout: 'Logged out', session_end: 'Session ended', start: 'Started', complete: 'Completed a course', quiz: 'Took a quiz',
  webinar: 'Attended a webinar', external: 'Added external CE', download: 'Downloaded notes',
};

export default async function Dashboard() {
  const u = await requireAdmin();
  const scope = userScope(u);
  const year = ceYearOf(sydDate());
  const { from, to } = ceYearRange(year);
  const week = new Date(Date.now() - 7 * 864e5);
  const [logins, completions, webinars, pendingReg, pendingExt, failedJobs, events, audits] = await Promise.all([
    db.activityEvent.count({ where: { type: 'login', createdAt: { gte: week }, user: scope } }),
    db.ceAward.count({ where: { sourceType: 'course', ceYear: year, user: scope } }),
    db.webinarAttendance.count({ where: { user: scope, webinar: { startsAt: { gte: new Date(from + 'T00:00:00+10:00'), lte: new Date(to + 'T23:59:59+10:00') } } } }),
    db.user.count({ where: { status: 'pending', deletedAt: null, ...scope } }),
    db.externalCe.count({ where: { status: 'pending', user: canView(u.role, 'external') ? scope : { id: -1 } } }),
    db.jobRun.count({ where: { status: 'failed', startedAt: { gte: new Date(Date.now() - 30 * 864e5) } } }),
    db.activityEvent.findMany({ where: { user: scope }, orderBy: { createdAt: 'desc' }, take: 12, include: { user: { select: { id: true, displayName: true } } } }),
    canView(u.role, 'audit') ? db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }) : Promise.resolve([]),
  ]);
  const links = [
    { label: 'Add a user', href: '/admin/users/new', ok: canEdit(u.role, 'users') },
    { label: 'Approve registrations', href: '/admin/registrations', ok: level(u.role, 'users') === 'full' },
    { label: 'Add a course', href: '/admin/courses/new', ok: canEdit(u.role, 'courses') },
    { label: 'Add a webinar', href: '/admin/webinars/new', ok: canEdit(u.role, 'webinars') },
    { label: 'Review external CE', href: '/admin/external-ce', ok: canView(u.role, 'external') },
    { label: 'CE report', href: '/gx-ce-report', ok: canView(u.role, 'reports') },
    { label: 'Edit pages', href: '/admin/pages', ok: canView(u.role, 'pages') },
    { label: 'Connections', href: '/admin/connections', ok: canView(u.role, 'connections') },
  ].filter(l => l.ok);
  return (
    <>
      <PageHead title={`Welcome, ${u.firstName}`} sub={`${ROLE_NAMES[u.role]} · CE year ${ceYearDisplay(year)} · ${level(u.role, 'users') === 'scoped' ? 'Showing GreenCross practices only' : 'Showing all users'}`} />
      <div className="a-kpis">
        <Kpi label="Logins in the last 7 days" value={logins} href={canView(u.role, 'users') ? '/admin/activity' : undefined} />
        <Kpi label={`Course completions in ${ceYearDisplay(year)}`} value={completions} href={canView(u.role, 'reports') ? '/admin/reports' : undefined} />
        <Kpi label={`Webinars attended in ${ceYearDisplay(year)}`} value={webinars} href={canView(u.role, 'webinars') ? '/admin/webinars' : undefined} />
        <Kpi label="Pending registrations" value={pendingReg} tone={pendingReg ? 'warn' : undefined} href={level(u.role, 'users') === 'full' ? '/admin/registrations' : undefined} />
        <Kpi label="Pending external CE" value={pendingExt} tone={pendingExt ? 'warn' : undefined} href={canView(u.role, 'external') ? '/admin/external-ce' : undefined} />
        <Kpi label="Failed jobs (30 days)" value={failedJobs} tone={failedJobs ? 'bad' : undefined} href={canView(u.role, 'connections') ? '/admin/connections' : undefined} />
      </div>
      <div className="a-cols">
        <div>
          <Card title="Recent learner activity" actions={canView(u.role, 'users') ? <Link href="/admin/activity" className="a-btn a-btn-line a-btn-sm">All activity</Link> : null}>
            <ul className="a-list">
              {events.length === 0 && <li className="a-muted">No activity yet.</li>}
              {events.map(e => (
                <li key={e.id}>
                  <span><Link href={`/admin/users/${e.user.id}`}>{e.user.displayName}</Link> · {EVENT_LABELS[e.type] || e.type}{e.refType ? <span className="a-muted"> ({e.refType} {e.refId})</span> : null}</span>
                  <span className="a-muted a-small">{fmtDateTime(e.createdAt)}</span>
                </li>
              ))}
            </ul>
          </Card>
          {audits.length > 0 && (
            <Card title="Recent admin changes" actions={<Link href="/admin/audit" className="a-btn a-btn-line a-btn-sm">Audit log</Link>}>
              <ul className="a-list">
                {audits.map(a => <li key={a.id}><span><b>{a.userName}</b> · {a.summary}</span><span className="a-muted a-small">{fmtDateTime(a.createdAt)}</span></li>)}
              </ul>
            </Card>
          )}
        </div>
        <Card title="Quick links">
          <ul className="a-list">{links.map(l => <li key={l.href}><Link href={l.href}>{l.label} →</Link></li>)}</ul>
        </Card>
      </div>
    </>
  );
}
