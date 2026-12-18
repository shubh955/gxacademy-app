import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { Banner } from '@/components/ui';
import NoAccess from '../NoAccess';
import { memberDetail, currentCeYear } from '@/lib/account';
import { fmtShort, pts, TYPE_LABELS } from '@/lib/util';

export const metadata = { title: 'Staff member' };

export default async function StaffMember({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requireUser('/manage-members/' + id);
  if (!u.isLeader || !u.practice) return <NoAccess msg="Manage Members is only for practice leaders." />;
  const year = currentCeYear();
  const m = Number.isInteger(Number(id)) ? await memberDetail(u.practice.id, Number(id), year) : null;
  if (!m) return <NoAccess msg="You can only view staff in your own practice." />;
  const s = m.user;
  return (<>
    <Banner title={s.name} sub={[s.jobTitle, s.email].filter(Boolean).join(' · ')} crumbs={[['Home', '/'], ['Manage Members', '/manage-members'], [s.name]]} />
    <div className="page"><div className="wrap">
      <div className="kpis">
        <div className="kpi gold"><div className="v">{pts(m.totals.total)}</div><div className="l">Structured points {year}</div></div>
        <div className="kpi"><div className="v">{m.started}</div><div className="l">Started</div></div>
        <div className="kpi"><div className="v">{m.completed}</div><div className="l">Completed</div></div>
        <div className="kpi"><div className="v">{m.certificates.length}</div><div className="l">Certificates</div></div>
      </div>
      <div className="tbl-wrap mb2"><table className="tbl">
        <thead><tr><th>CE year {year}</th><th className="num">Academy CE</th><th className="num">Academy Live</th><th className="num">Events CE</th><th className="num">Total structured</th><th className="num">Unstructured</th></tr></thead>
        <tbody><tr><td>Points</td><td className="num">{pts(m.totals.academyS)}</td><td className="num">{pts(m.totals.live)}</td><td className="num">{pts(m.totals.events)}</td><td className="num"><b>{pts(m.totals.total)}</b></td><td className="num">{pts(m.totals.academyU)}</td></tr></tbody>
      </table></div>

      <h3>Progress by course</h3>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Title</th><th>Type</th><th>Progress</th><th>Completed</th><th className="num">Points</th></tr></thead>
        <tbody>
          {m.courses.map(c => (
            <tr key={c.courseId}>
              <td><Link href={c.url}>{c.title}</Link></td><td>{TYPE_LABELS[c.type] || c.type}</td>
              <td style={{ minWidth: 150 }}><div className={'bar' + (c.done ? ' green' : '')}><i style={{ width: c.percent + '%' }} /></div><span className="small muted">{c.percent}%</span></td>
              <td>{c.completedOn ? fmtShort(c.completedOn) : '—'}</td>
              <td className="num">{c.points ?? '—'}</td>
            </tr>
          ))}
          {!m.courses.length && <tr><td colSpan={5} className="muted center">No learning activity yet.</td></tr>}
        </tbody>
      </table></div>

      <h3 className="mt3">Live webinars</h3>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Webinar</th><th>Date</th><th className="num">Minutes</th></tr></thead>
        <tbody>
          {m.webinars.map((w, i) => <tr key={i}><td><Link href={w.url}>{w.title}</Link></td><td>{fmtShort(w.date)}</td><td className="num">{w.minutes}</td></tr>)}
          {!m.webinars.length && <tr><td colSpan={3} className="muted center">None</td></tr>}
        </tbody>
      </table></div>

      <h3 className="mt3">Certificates</h3>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Title</th><th>Points</th><th>Date</th><th>Number</th></tr></thead>
        <tbody>
          {m.certificates.map(c => <tr key={c.id}><td><Link href={'/certificate/' + c.number}>{c.title}</Link></td><td>{c.points || '—'}</td><td>{fmtShort(c.issuedOn)}</td><td>{c.number}</td></tr>)}
          {!m.certificates.length && <tr><td colSpan={4} className="muted center">No certificates yet.</td></tr>}
        </tbody>
      </table></div>

      <Link className="btn btn-line mt2" href="/manage-members">‹ Back to staff list</Link>
    </div></div>
  </>);
}
