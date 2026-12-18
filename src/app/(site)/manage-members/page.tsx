import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { Banner } from '@/components/ui';
import LtvButton from '@/components/account/LtvButton';
import NoAccess from './NoAccess';
import { staffRows, practiceAssigned, practiceInvoices, currentCeYear } from '@/lib/account';
import { initials, fmtShort, pts, TYPE_LABELS } from '@/lib/util';

export const metadata = { title: 'Manage Members' };
const TABS: [string, string][] = [['staff', 'Staff'], ['assigned', 'Assigned courses'], ['invoices', 'Invoices']];

export default async function ManageMembers({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const q = await searchParams;
  const u = await requireUser('/manage-members');
  if (!u.isLeader || !u.practice) return <NoAccess msg="Manage Members is only for practice leaders." />;
  const p = u.practice, year = currentCeYear();
  const tab = TABS.some(t => t[0] === q.tab) ? q.tab! : 'staff';
  const staff = await staffRows(p.id, year);
  const first = (n: string) => n.replace(/^Dr\.?\s+/, '').split(/\s+/)[0];

  let body: React.ReactNode;
  if (tab === 'staff') {
    body = (<>
      <div className="row spread mb2">
        <span className="muted">{staff.length} members · CE year {year}</span>
        <div className="row">
          <a className="btn btn-line btn-sm" href={`/api/practice/staff.csv?year=${year}`}>⬇ Export CSV</a>
          <LtvButton className="btn btn-gold btn-sm" what="Adding a staff member (seat and payment)" label="+ Add staff" />
        </div>
      </div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th className="num">Started</th><th className="num">Completed</th><th className="num">Certificates</th><th className="num">Structured pts</th><th>Last login</th><th></th></tr></thead>
        <tbody>
          {staff.map(s => (
            <tr key={s.id}>
              <td><div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><span className="avatar md" style={{ width: 34, height: 34, fontSize: 12 }}>{initials(s.name)}</span><b style={{ color: '#001939' }}>{s.name}</b></div></td>
              <td>{s.email}</td>
              <td>{s.isLeader ? <span className="badge b-navy">Leader</span> : <span className="badge b-gray">Staff</span>}{s.status !== 'active' && <> <span className="badge b-warn">{s.status}</span></>}</td>
              <td className="num">{s.started}</td><td className="num">{s.completed}</td><td className="num">{s.certificates}</td>
              <td className="num"><b>{pts(s.points)}</b></td>
              <td>{s.lastLogin ? fmtShort(s.lastLogin) : <span className="badge b-warn">Never</span>}</td>
              <td><Link className="btn btn-navy btn-sm" href={'/manage-members/' + s.id}>View</Link></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>);
  } else if (tab === 'assigned') {
    const rows = await practiceAssigned(p.id, staff.map(s => s.id));
    body = (<>
      <p className="muted">Courses assigned to everyone in your practice. They appear under “Assigned To Me” for each staff member.</p>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Course</th><th>Type</th><th>Due</th>{staff.map(s => <th key={s.id} className="num" title={s.name}>{first(s.name)}</th>)}</tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.courseId}>
              <td><Link href={r.url}>{r.title}</Link></td><td>{TYPE_LABELS[r.type] || r.type}</td><td>{r.dueOn ? fmtShort(r.dueOn) : '—'}</td>
              {staff.map(s => { const x = r.progress[s.id]; return <td key={s.id} className="num">{x?.done ? <span className="badge b-ok">Done</span> : x?.percent ? x.percent + '%' : <span className="muted">—</span>}</td>; })}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={3 + staff.length} className="muted center">No courses are assigned to your practice yet.</td></tr>}
        </tbody>
      </table></div>
      <div className="note">GreenCross assigns courses to practices in the admin panel.</div>
    </>);
  } else {
    const inv = await practiceInvoices(p.id);
    body = (<>
      <p className="muted">Invoices come from Let&apos;s Talk Vet for your practice only.</p>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Invoice</th><th>Date</th><th>Period</th><th className="num">Seats</th><th className="num">Amount (AUD)</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {inv.map(i => (
            <tr key={i.id}>
              <td><b>{i.id}</b></td><td>{fmtShort(i.issuedOn)}</td><td>{i.period}</td><td className="num">{i.seats}</td><td className="num">${i.amount.toFixed(2)}</td>
              <td>{i.status === 'Paid' ? <span className="badge b-ok">Paid</span> : <span className="badge b-warn">{i.status}</span>}</td>
              <td><LtvButton className="btn btn-line btn-sm" what={`The PDF of invoice ${i.id}`} label="Download" /></td>
            </tr>
          ))}
          {!inv.length && <tr><td colSpan={7} className="muted center">No invoices yet.</td></tr>}
        </tbody>
      </table></div>
      <div className="alert alert-warn mt2">These are copies of your invoices. The invoice PDFs come from Let&apos;s Talk Vet, and that connection is on hold for now.</div>
    </>);
  }

  const completed = staff.reduce((s, x) => s + x.completed, 0);
  return (<>
    <Banner title="Manage Members" sub={p.name} crumbs={[['Home', '/'], ['Manage Members']]} />
    <div className="page"><div className="wrap">
      <div className="kpis">
        <div className="kpi gold"><div className="v">{pts(staff.reduce((s, x) => s + x.points, 0))}</div><div className="l">Practice structured points {year}</div></div>
        <div className="kpi"><div className="v">{staff.length}</div><div className="l">Members</div></div>
        <div className="kpi"><div className="v">{completed}</div><div className="l">Completed items</div></div>
        <div className="kpi"><div className="v">{staff.filter(s => !s.lastLogin).length}</div><div className="l">Never logged in</div></div>
      </div>
      <div className="tabs">{TABS.map(t => <Link key={t[0]} className={tab === t[0] ? 'on' : ''} href={t[0] === 'staff' ? '/manage-members' : '/manage-members?tab=' + t[0]}>{t[1]}</Link>)}</div>
      {body}
    </div></div>
  </>);
}
