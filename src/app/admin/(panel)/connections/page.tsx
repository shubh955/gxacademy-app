import Link from 'next/link';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { getSetting } from '@/lib/settings';
import { fmtDateTime } from '@/lib/util';
import { JOBS } from '@/lib/admin/jobs';
import { PageHead, Card } from '@/components/admin/Page';
import { Pill, statusKind } from '@/components/admin/pill';
import JobsPanel from './JobsPanel';

export const dynamic = 'force-dynamic';

export default async function Connections() {
  const u = await requireAdmin('connections');
  const last = (job: string) => db.jobRun.findFirst({ where: { job }, orderBy: { startedAt: 'desc' } });
  const [vimeo, bigmarker, partner, partnerFails, email, ltvMode, runs, sessionsJob, ceJob] = await Promise.all([
    last('vimeo_length'), last('bigmarker_sync'), db.partnerRequest.findFirst({ orderBy: { createdAt: 'desc' } }),
    db.partnerRequest.count({ where: { ok: false, createdAt: { gte: new Date(Date.now() - 7 * 864e5) } } }),
    db.emailLog.findFirst({ orderBy: { createdAt: 'desc' } }), getSetting('ltv_mode'),
    db.jobRun.findMany({ orderBy: { startedAt: 'desc' }, take: 30 }), last('session_cleanup'), last('ce_total_check'),
  ]);
  const card = (title: string, state: 'ok' | 'bad' | 'warn', lines: React.ReactNode[], link?: { href: string; label: string }) => (
    <Card className={'a-statuscard ' + state} title={<>{title} <Pill kind={state === 'ok' ? 'ok' : state === 'bad' ? 'bad' : 'warn'}>{state === 'ok' ? 'Working' : state === 'bad' ? 'Problem' : 'Check'}</Pill></>}>
      <ul className="a-list">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      {link && <Link href={link.href} className="a-btn a-btn-line a-btn-sm mt1">{link.label}</Link>}
    </Card>
  );
  const jobState = (r: { status: string } | null) => (!r ? 'warn' : r.status === 'failed' ? 'bad' : 'ok') as 'ok' | 'bad' | 'warn';
  return (
    <>
      <PageHead title="Connections" sub="Outside services the CPD Library talks to, and the background jobs." />
      <div className="a-grid2">
        {card('Vimeo', jobState(vimeo), [<>Video lengths: {vimeo ? <>{vimeo.message || vimeo.status} <span className="a-muted">({fmtDateTime(vimeo.startedAt)})</span></> : 'not run yet'}</>, <span className="a-muted">Lengths drive CE points for lectures.</span>])}
        {card('BigMarker', jobState(bigmarker), [<>Last sync: {bigmarker ? <>{bigmarker.message} <span className="a-muted">({fmtDateTime(bigmarker.startedAt)})</span></> : 'never'}</>, <span className="a-muted">Demo uses sample attendee lists.</span>], { href: '/admin/webinars', label: 'Webinars' })}
        {card("Let's Talk Vet", partner && !partner.ok ? 'bad' : partnerFails ? 'warn' : 'ok', [
          <>Mode: <b>{ltvMode}</b></>,
          <>Last request: {partner ? <>{partner.direction === 'in' ? 'in' : 'out'} {partner.endpoint} → {partner.status} <span className="a-muted">({fmtDateTime(partner.createdAt)})</span></> : 'none'}</>,
          <>Failed in the last 7 days: {partnerFails}</>,
        ], { href: '/admin/connections/partner-log', label: 'Partner request log' })}
        {card('Email (Brevo)', email && email.status === 'failed' ? 'bad' : 'ok', [<>Last email: {email ? <>{email.subject} → {email.to} <Pill kind={statusKind(email.status)}>{email.status}</Pill> <span className="a-muted">({fmtDateTime(email.createdAt)})</span></> : 'none'}</>, <span className="a-muted">Demo saves emails to the log instead of sending.</span>], { href: '/admin/connections/email-log', label: 'Email log' })}
      </div>
      <JobsPanel canRun={canEdit(u.role, 'connections')}
        jobs={Object.entries(JOBS).map(([key, j]) => {
          const l = key === 'bigmarker_sync' ? bigmarker : key === 'session_cleanup' ? sessionsJob : ceJob;
          return { key, ...j, last: l ? `${l.status} · ${fmtDateTime(l.startedAt)}` : 'never', lastStatus: l?.status || '' };
        })}
        runs={runs.map(r => ({ id: r.id, job: r.job, status: r.status, message: r.message, started: fmtDateTime(r.startedAt), startedSort: r.startedAt.toISOString(), took: r.finishedAt ? `${Math.max(0, Math.round((r.finishedAt.getTime() - r.startedAt.getTime()) / 100) / 10)} s` : '' }))} />
    </>
  );
}
