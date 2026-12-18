import { requireAdmin } from '@/lib/auth';
import { level } from '@/lib/permissions';
import { ceReport } from '@/lib/reports';
import { fmtDate, pts, TYPE_LABELS } from '@/lib/util';
import { PageHead, Card, Kpi } from '@/components/admin/Page';

export const dynamic = 'force-dynamic';

export default async function Reports() {
  const u = await requireAdmin('reports');
  const scoped = level(u.role, 'reports') === 'scoped';
  const r = await ceReport({ scope: scoped ? 'greencross' : 'all' });
  const s = r.summary;
  return (
    <>
      <PageHead title="CE reports" sub={`${fmtDate(s.from)} to ${fmtDate(s.to)} · ${scoped ? 'GreenCross practices' : 'All learners'} · admin accounts are left out.`}
        actions={<a href="/gx-ce-report" className="a-btn a-btn-gold">Open the full CE report</a>} />
      <div className="a-kpis">
        <Kpi label="Learners" value={s.users} />
        <Kpi label="Active learners" value={s.activeUsers} />
        <Kpi label="Never logged in" value={s.neverLoggedIn} />
        <Kpi label="Course completions" value={s.completions} />
        <Kpi label="Webinars attended" value={s.webinarsAttended} />
        <Kpi label="External CE approved" value={s.externalApproved} />
        <Kpi label="Structured points" value={pts(s.structured)} />
        <Kpi label="Unstructured points" value={pts(s.unstructured)} />
        <Kpi label="Live webinar points" value={pts(s.live)} />
        <Kpi label="External points" value={pts(s.external)} />
        <Kpi label="Total points" value={pts(s.total)} />
      </div>
      <div className="a-grid2">
        <Card title="Top learners">
          <table className="a-simple">
            <thead><tr><th>Learner</th><th>Practice</th><th className="num">Completed</th><th className="num">Total</th></tr></thead>
            <tbody>{[...r.byUser].sort((a, b) => b.total - a.total).slice(0, 10).map(x => <tr key={x.id}><td><a href={`/admin/users/${x.id}`}>{x.name}</a></td><td>{x.practice}</td><td className="num">{x.completed}</td><td className="num"><b>{pts(x.total)}</b></td></tr>)}</tbody>
          </table>
        </Card>
        <Card title="Courses and webinars">
          <table className="a-simple">
            <thead><tr><th>Title</th><th>Type</th><th className="num">Started</th><th className="num">Completed</th></tr></thead>
            <tbody>{r.byCourse.slice(0, 12).map((x, i) => <tr key={i}><td>{x.title}</td><td>{TYPE_LABELS[x.type] || x.type}</td><td className="num">{x.started}</td><td className="num">{x.completions}</td></tr>)}</tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
