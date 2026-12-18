import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { Banner } from '@/components/ui';
import { YearSelect, Pager } from '@/components/account/Nav';
import { dashboardFull, pickTab, pickYear, currentCeYear, DASH_TABS } from '@/lib/account';
import { TYPE_LABELS, fmtDate, fmtShort, pts } from '@/lib/util';

export const metadata = { title: 'My CE Dashboard' };
const PER = 10;

function StatusBadge({ s }: { s: string }) {
  if (s === 'approved') return <span className="badge b-ok">Approved</span>;
  if (s === 'rejected') return <span className="badge b-bad">Rejected</span>;
  return <span className="badge b-warn">Waiting for approval</span>;
}

export default async function CeDashboard({ searchParams }: { searchParams: Promise<{ tab?: string; year?: string; pg?: string }> }) {
  const q = await searchParams;
  const u = await requireUser('/my-ce-dashboard');
  const tab = pickTab(q.tab), year = pickYear(q.year), pg = Math.max(1, Number(q.pg) || 1);
  const d = await dashboardFull(u.id, year);
  const t = d.totals;
  const page = <T,>(rows: T[]) => rows.slice((pg - 1) * PER, pg * PER);
  const tabUrl = (k: string) => `/my-ce-dashboard?tab=${k}&year=${year}`;

  let body: React.ReactNode;
  if (tab === 'academy') {
    body = (<>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Type</th><th>Title</th><th className="num">Structured</th><th className="num">Unstructured</th><th>Progress</th><th>Quiz</th><th>Completed</th><th>Certificate</th></tr></thead>
        <tbody>
          {page(d.academy).map(a => (
            <tr key={a.id}>
              <td><span className="badge b-gray">{TYPE_LABELS[a.courseType] || a.courseType}</span></td>
              <td>{a.url ? <Link href={a.url}>{a.title}</Link> : a.title}{a.sourceType === 'correction' && <span className="small muted"> (correction)</span>}</td>
              <td className="num">{pts(a.structured)}</td><td className="num">{pts(a.unstructured)}</td>
              <td><span className="badge b-ok">100%</span></td>
              <td>{a.quiz != null ? a.quiz + '%' : '—'}</td>
              <td>{fmtShort(a.date)}</td>
              <td>{a.certificate ? <Link href={'/certificate/' + a.certificate}>View</Link> : '—'}</td>
            </tr>
          ))}
          {!d.academy.length && <tr><td colSpan={8} className="muted center">No completed content in {year} yet.</td></tr>}
        </tbody>
        <tfoot><tr><td colSpan={2}>Total for {year}</td><td className="num">{pts(t.academyS)}</td><td className="num">{pts(t.academyU)}</td><td colSpan={4}></td></tr></tfoot>
      </table></div>
      <Pager total={d.academy.length} page={pg} per={PER} />
      {d.inProgress.length > 0 && year === currentCeYear() && (<>
        <h3 className="mt3">In progress</h3>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Type</th><th>Title</th><th>Progress</th><th>Quiz</th><th>Last activity</th><th></th></tr></thead>
          <tbody>
            {d.inProgress.map(p => (
              <tr key={p.courseId}>
                <td><span className="badge b-gray">{TYPE_LABELS[p.type] || p.type}</span></td>
                <td>{p.title}</td>
                <td style={{ minWidth: 160 }}><div className="bar"><i style={{ width: p.progress + '%' }} /></div><span className="small muted">{p.progress}%</span></td>
                <td>{p.quiz != null ? p.quiz + '%' : '—'}</td>
                <td>{fmtShort(p.updated)}</td>
                <td><Link className="btn btn-navy btn-sm" href={p.url}>Continue</Link></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </>)}
    </>);
  } else if (tab === 'live') {
    body = (<>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Webinar</th><th>Date</th><th>Attended</th><th className="num">Structured</th><th>Certificate</th></tr></thead>
        <tbody>
          {page(d.live).map(a => (
            <tr key={a.id}>
              <td>{a.url ? <Link href={a.url}>{a.title}</Link> : a.title}{a.series && <><br /><span className="small muted">{a.series}</span></>}</td>
              <td>{fmtShort(a.date)}</td>
              <td>{a.minutes != null ? a.minutes + ' min' : '—'}</td>
              <td className="num">{pts(a.points)}</td>
              <td>{a.certificate ? <Link href={'/certificate/' + a.certificate}>View</Link> : '—'}</td>
            </tr>
          ))}
          {!d.live.length && <tr><td colSpan={5} className="muted center">No live webinars attended in {year}. <Link href="/upcoming-webinars">See upcoming webinars</Link></td></tr>}
        </tbody>
        <tfoot><tr><td colSpan={3}>Total for {year}</td><td className="num">{pts(t.live)}</td><td></td></tr></tfoot>
      </table></div>
      <Pager total={d.live.length} page={pg} per={PER} />
      <div className="note">Attendance comes from BigMarker after each webinar and is matched to your account by email.</div>
    </>);
  } else if (tab === 'events') {
    body = (<>
      <div className="row spread mb2"><span className="muted">CPD from other providers (conferences, workshops, other online courses).</span><Link className="btn btn-gold btn-sm" href="/track-external-ce">+ Track External CE</Link></div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Title</th><th>Date</th><th>Venue</th><th className="num">Hours</th><th>Certificate</th><th>Status</th></tr></thead>
        <tbody>
          {page(d.external).map(x => (
            <tr key={x.id}>
              <td>{x.title}</td><td>{fmtShort(x.date)}</td><td>{x.venue}</td><td className="num">{pts(x.hours)}</td>
              <td className="small">{x.filePath ? <a href={'/api/uploads/' + x.id} target="_blank" rel="noopener">{x.fileName || 'View file'}</a> : '—'}</td>
              <td><StatusBadge s={x.status} />{x.status === 'rejected' && x.note && <div className="small muted">{x.note}</div>}</td>
            </tr>
          ))}
          {!d.external.length && <tr><td colSpan={6} className="muted center">No external CE in {year}.</td></tr>}
        </tbody>
        <tfoot><tr><td colSpan={3}>Approved total for {year}</td><td className="num">{pts(t.events)}</td><td colSpan={2}></td></tr></tfoot>
      </table></div>
      <Pager total={d.external.length} page={pg} per={PER} />
    </>);
  } else {
    body = (<>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Source</th><th className="num">Structured</th><th className="num">Unstructured</th></tr></thead>
        <tbody>
          <tr><td>Academy CE (lectures, procedures, courses, reading)</td><td className="num">{pts(t.academyS)}</td><td className="num">{pts(t.academyU)}</td></tr>
          <tr><td>Academy Live (webinars)</td><td className="num">{pts(t.live)}</td><td className="num">0</td></tr>
          <tr><td>Events CE (external, approved)</td><td className="num">{pts(t.events)}</td><td className="num">0</td></tr>
        </tbody>
        <tfoot><tr><td>Total Points {year}</td><td className="num" style={{ fontSize: 18 }}>{pts(t.total)}</td><td className="num">{pts(t.academyU)}</td></tr></tfoot>
      </table></div>
      <h3 className="mt3">Earlier CE years</h3>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>CE year</th><th className="num">Academy CE</th><th className="num">Academy Live</th><th className="num">Events CE</th><th className="num">Total structured</th><th className="num">Unstructured</th></tr></thead>
        <tbody>
          {d.byYear.map(y => (
            <tr key={y.year}><td><Link href={`/my-ce-dashboard?tab=total&year=${y.year}`}>{y.year}</Link></td><td className="num">{pts(y.academyS)}</td><td className="num">{pts(y.live)}</td><td className="num">{pts(y.events)}</td><td className="num"><b>{pts(y.total)}</b></td><td className="num">{pts(y.academyU)}</td></tr>
          ))}
        </tbody>
      </table></div>
      <div className="note"><b>Total Points counts structured points only.</b> Unstructured points are shown separately. The CE year runs from 1 July to 30 June.</div>
    </>);
  }

  return (<>
    <Banner title="My CE Dashboard" sub="Your CPD points for each CE year (1 July – 30 June)." crumbs={[['Home', '/'], ['My CE Dashboard']]} />
    <div className="page"><div className="wrap">
      <div className="dash-head">
        <div><h2 className="mb0">CE Year {year}</h2><div className="muted small">{fmtDate(d.range.from)} – {fmtDate(d.range.to)}</div></div>
        <div className="row">
          <YearSelect years={d.years.includes(year) ? d.years : [year, ...d.years]} year={year} />
          <a className="btn btn-line btn-sm" href={`/api/dashboard/csv?tab=${tab}&year=${year}`}>⬇ Download CSV</a>
          <Link className="btn btn-gold btn-sm" href="/track-external-ce">+ Track External CE</Link>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi gold"><div className="v">{pts(t.total)}</div><div className="l">Total structured points</div></div>
        <div className="kpi"><div className="v">{pts(t.academyS)}</div><div className="l">Academy CE (structured)</div></div>
        <div className="kpi"><div className="v">{pts(t.live)}</div><div className="l">Academy Live</div></div>
        <div className="kpi"><div className="v">{pts(t.academyU)}</div><div className="l">Unstructured (shown separately)</div></div>
      </div>
      <div className="tabs">{DASH_TABS.map(x => <Link key={x[0]} className={tab === x[0] ? 'on' : ''} href={tabUrl(x[0])}>{x[1]}</Link>)}</div>
      {body}
    </div></div>
  </>);
}
