import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { canView, level } from '@/lib/permissions';
import { Banner } from '@/components/ui';
import NoAccess from '../manage-members/NoAccess';
import ReportUserSheet from '@/components/account/ReportUserSheet';
import { fullReport, reportFilterFor, pickSheet, summaryRows, REPORT_COLS, REPORT_FROM } from '@/lib/account';
import { fmtShort, pts, sydDate, TYPE_LABELS } from '@/lib/util';

export const metadata = { title: 'GX CE Report' };
const SHEETS: [string, string][] = [['summary', 'Site summary'], ['user', 'By user'], ['course', 'By course']];
const inp: React.CSSProperties = { border: '1px solid #cfd6df', borderRadius: 8, padding: 9 };

export default async function GxCeReport({ searchParams }: { searchParams: Promise<{ sheet?: string; from?: string; to?: string; practice?: string }> }) {
  const q = await searchParams;
  const u = await requireUser('/gx-ce-report');
  if (!u.isAdmin || !canView(u.role, 'reports')) return <NoAccess msg="The GX CE Report is only for approved GreenCross staff." />;
  const sheet = pickSheet(q.sheet);
  let f;
  try { f = await reportFilterFor(u, q); }
  catch { f = await reportFilterFor(u, { from: q.from, to: q.to }); }
  const { practices, ...filter } = f;
  const r = await fullReport(filter);
  const s = r.summary;
  const qs = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(o)) if (v) p.set(k, v);
    return p.toString();
  };
  const base = { from: q.from, to: q.to, practice: filter.practiceId ? String(filter.practiceId) : undefined };
  const csvUrl = '/api/reports/ce?' + qs({ ...base, sheet, format: 'csv' });
  const scoped = level(u.role, 'reports') === 'scoped';

  let body: React.ReactNode;
  if (sheet === 'summary') {
    body = (<>
      <div className="kpis">
        <div className="kpi gold"><div className="v">{pts(s.total)}</div><div className="l">Structured points awarded</div></div>
        <div className="kpi"><div className="v">{s.users}</div><div className="l">Learners in report</div></div>
        <div className="kpi"><div className="v">{s.activeUsers}</div><div className="l">Active (logged in since {fmtShort(s.from)})</div></div>
        <div className="kpi"><div className="v">{s.neverLoggedIn}</div><div className="l">Never logged in</div></div>
      </div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Measure</th><th className="num">Value</th></tr></thead>
        <tbody>{summaryRows(r).slice(5).map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{typeof v === 'number' ? pts(v) : v}</td></tr>)}</tbody>
      </table></div>
    </>);
  } else if (sheet === 'user') {
    body = <ReportUserSheet rows={r.byUser} cols={REPORT_COLS} csvUrl={csvUrl} />;
  } else {
    body = (
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>Title</th><th>Type</th><th className="num">Started</th><th className="num">Completed</th><th className="num">Avg quiz score</th><th className="num">Structured</th><th className="num">Unstructured</th></tr></thead>
        <tbody>
          {r.byCourse.map((c, i) => (
            <tr key={i}><td>{c.title}</td><td>{TYPE_LABELS[c.type] || c.type}</td><td className="num">{c.started}</td><td className="num">{c.completions}</td>
              <td className="num">{c.avgQuiz != null ? c.avgQuiz + '%' : '—'}</td><td className="num">{pts(c.structured)}</td><td className="num">{pts(c.unstructured)}</td></tr>
          ))}
          {!r.byCourse.length && <tr><td colSpan={7} className="muted center">No activity in this period.</td></tr>}
        </tbody>
      </table></div>
    );
  }

  return (<>
    <Banner title="GX CE Report" sub={`CPD activity across ${scoped ? 'GreenCross practices' : 'all practices'}. Admin accounts are left out of the report.`} crumbs={[['Home', '/'], ['GX CE Report']]} />
    <div className="page"><div className="wrap">
      <form className="filters" method="get" action="/gx-ce-report">
        <input type="hidden" name="sheet" value={sheet} />
        <label className="small">From <input type="date" name="from" defaultValue={s.from} min={REPORT_FROM} max={sydDate()} style={inp} /></label>
        <label className="small">To <input type="date" name="to" defaultValue={s.to} min={REPORT_FROM} style={inp} /></label>
        <select name="practice" defaultValue={filter.practiceId ? String(filter.practiceId) : ''} aria-label="Practice">
          <option value="">{scoped ? 'All GreenCross practices' : 'All practices'}</option>
          {practices.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button className="btn btn-navy btn-sm">Apply</button>
        <a className="btn btn-gold btn-sm" href={csvUrl}>⬇ Export to Excel (CSV)</a>
      </form>
      <div className="tabs">{SHEETS.map(t => <Link key={t[0]} className={sheet === t[0] ? 'on' : ''} href={'/gx-ce-report?' + qs({ ...base, sheet: t[0] })}>{t[1]}</Link>)}</div>
      {body}
      <div className="note">The report starts from 1 July 2026 and reads the same point records as each person&apos;s CE Dashboard, so the totals always match. Dates run from {fmtShort(s.from)} to {fmtShort(s.to)}.</div>
    </div></div>
  </>);
}
