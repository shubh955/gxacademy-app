import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit, canAssignRole, isAdminRole, level } from '@/lib/permissions';
import { userDashboard } from '@/lib/reports';
import { ceYearOf, ceYearDisplay } from '@/lib/ce';
import { sydDate, fmtDate, fmtDateTime, pts, ROLE_NAMES, TYPE_LABELS } from '@/lib/util';
import { userScope } from '@/lib/admin/scope';
import { PageHead, Card } from '@/components/admin/Page';
import { Pill, statusKind } from '@/components/admin/pill';
import UserForm from '../UserForm';
import UserActions from './UserActions';
import CorrectionForm from './CorrectionForm';

export const dynamic = 'force-dynamic';

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireAdmin('users');
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const user = await db.user.findFirst({ where: { id, ...userScope(u) }, include: { memberships: { include: { practice: true } } } });
  if (!user) notFound();
  const [dash, certs, events, sessions, awards, badges] = await Promise.all([
    userDashboard(id, ceYearOf(sydDate())),
    db.certificate.findMany({ where: { userId: id }, orderBy: { issuedOn: 'desc' } }),
    db.activityEvent.findMany({ where: { userId: id }, orderBy: { createdAt: 'desc' }, take: 20 }),
    db.session.findMany({ where: { userId: id }, orderBy: { createdAt: 'desc' }, take: 10 }),
    db.ceAward.findMany({ where: { userId: id }, orderBy: { earnedOn: 'desc' }, take: 50 }),
    db.userBadge.findMany({ where: { userId: id }, include: { badge: true } }),
  ]);
  const edit = canEdit(u.role, 'users');
  // Admin accounts can only be changed by roles with full user rights; WEQ Admin accounts only by a WEQ Admin.
  const manage = edit && (!isAdminRole(user.role) || level(u.role, 'users') === 'full') && (user.role !== 'weq_admin' || u.role === 'weq_admin');
  const self = user.id === u.id;
  const roles = Object.entries(ROLE_NAMES).filter(([r]) => r === user.role || canAssignRole(u.role, r)).map(([value, label]) => ({ value, label }));
  const openSessions = sessions.filter(s => !s.endedAt && s.expiresAt > new Date()).length;
  return (
    <>
      <PageHead title={user.displayName} back={{ href: '/admin/users', label: 'Users' }}
        sub={<>{user.email} · {ROLE_NAMES[user.role]} · <Pill kind={statusKind(user.deletedAt ? 'deleted' : user.status)}>{user.deletedAt ? 'deleted' : user.status}</Pill></>} />
      {!manage && <div className="a-alert a-alert-info">{edit ? 'Your role cannot change this account.' : 'Your role can view users but not change them.'}</div>}
      <div className="a-cols">
        <div>
          <UserForm mode="edit" user={user} roles={roles} readOnly={!manage} />
          <Card title="CE totals by year" actions={<span className="a-muted a-small">Total = structured + live + external</span>}>
            <table className="a-simple">
              <thead><tr><th>CE year</th><th className="num">Structured</th><th className="num">Unstructured</th><th className="num">Live webinars</th><th className="num">External</th><th className="num">Total</th></tr></thead>
              <tbody>{dash.byYear.map(y => (
                <tr key={y.year}><td>{ceYearDisplay(y.year)}</td><td className="num">{pts(y.academyS)}</td><td className="num">{pts(y.academyU)}</td><td className="num">{pts(y.live)}</td><td className="num">{pts(y.events)}</td><td className="num"><b>{pts(y.total)}</b></td></tr>
              ))}</tbody>
            </table>
          </Card>
          <Card title={`CE awards (${awards.length})`}>
            <table className="a-simple">
              <thead><tr><th>Date</th><th>What</th><th>Source</th><th className="num">Structured</th><th className="num">Unstructured</th></tr></thead>
              <tbody>
                {awards.length === 0 && <tr><td colSpan={5} className="a-muted">No CE yet.</td></tr>}
                {awards.map(a => (
                  <tr key={a.id}><td className="nowrap">{fmtDate(a.earnedOn)}</td><td>{a.title}{a.reason && <div className="a-muted a-small">Reason: {a.reason}</div>}</td>
                    <td>{TYPE_LABELS[a.sourceType] || a.sourceType}</td><td className="num">{pts(a.structured)}</td><td className="num">{pts(a.unstructured)}</td></tr>
                ))}
              </tbody>
            </table>
          </Card>
          {edit && !user.deletedAt && <CorrectionForm userId={user.id} />}
        </div>
        <div>
          <UserActions user={{ id: user.id, name: user.displayName, role: user.role, status: user.status, deleted: !!user.deletedAt }} roles={roles} manage={manage && !self} canEdit={edit && (manage || !isAdminRole(user.role))} openSessions={openSessions} />
          <Card title="Practice">
            {user.memberships.length === 0 ? <p className="a-muted">Not a member of a practice.</p> : (
              <ul className="a-list">{user.memberships.map(m => <li key={m.practiceId}><Link href={`/admin/practices/${m.practiceId}`}>{m.practice.name}</Link>{m.isLeader && <Pill kind="gold">Leader</Pill>}</li>)}</ul>
            )}
          </Card>
          <Card title="Account">
            <dl className="a-dl">
              <dt>Joined</dt><dd>{fmtDate(user.createdAt)}</dd>
              <dt>Last login</dt><dd>{user.lastLoginAt ? fmtDateTime(user.lastLoginAt) : 'Never'}</dd>
              <dt>Subscription</dt><dd>{user.subscriptionStatus}{user.subscriptionEndsAt ? ` (ends ${fmtDate(user.subscriptionEndsAt)})` : ''}</dd>
              <dt>Let&apos;s Talk Vet id</dt><dd>{user.ltvId || '—'}</dd>
              <dt>Badges</dt><dd>{badges.length ? badges.map(b => `${b.badge.icon} ${b.badge.name}`).join(', ') : 'None yet'}</dd>
            </dl>
          </Card>
          <Card title={`Certificates (${certs.length})`}>
            <ul className="a-list">
              {certs.length === 0 && <li className="a-muted">None yet.</li>}
              {certs.map(c => <li key={c.id}><span><a href={`/certificate/${c.number}`} target="_blank">{c.title}</a><div className="a-muted a-small">{c.number} · {fmtDate(c.issuedOn)}</div></span>{c.revokedAt && <Pill kind="bad">revoked</Pill>}</li>)}
            </ul>
          </Card>
          <Card title="Sessions">
            <ul className="a-list">
              {sessions.length === 0 && <li className="a-muted">No sessions.</li>}
              {sessions.map(s => <li key={s.id}><span>{fmtDateTime(s.createdAt)}<div className="a-muted a-small">{s.ip} · {s.userAgent.slice(0, 40)}</div></span>
                <Pill kind={s.endedAt ? 'grey' : s.expiresAt < new Date() ? 'warn' : 'ok'}>{s.endedAt ? `ended (${s.endReason})` : s.expiresAt < new Date() ? 'expired' : 'open'}</Pill></li>)}
            </ul>
          </Card>
          <Card title="Recent activity">
            <ul className="a-list">
              {events.length === 0 && <li className="a-muted">No activity.</li>}
              {events.map(e => <li key={e.id}><span>{e.type}{e.refType && <span className="a-muted"> · {e.refType} {e.refId}</span>}</span><span className="a-muted a-small">{fmtDateTime(e.createdAt)}</span></li>)}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
