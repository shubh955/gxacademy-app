// CE report (8.15). Admins with "reports" (GreenCross only for GreenCross Admin); practice leaders get their own practice only.
// ?from=YYYY-MM-DD&to=YYYY-MM-DD&practice=ID&sheet=summary|user|course&format=json|csv&hide=practice,jobTitle (CSV columns to leave out)
import { handler, ok, apiUser } from '@/lib/api';
import { csv } from '@/lib/util';
import { fullReport, reportCsv, reportFilterFor, pickSheet, summaryRows } from '@/lib/account';

export const GET = handler(async (req: Request) => {
  const u = await apiUser();
  const q = new URL(req.url).searchParams;
  const { practices, ...filter } = await reportFilterFor(u, { from: q.get('from'), to: q.get('to'), practice: q.get('practice') });
  const r = await fullReport(filter);
  const sheet = pickSheet(q.get('sheet'));
  if (q.get('format') === 'csv') {
    const hide = (q.get('hide') || '').split(',').map(s => s.trim()).filter(Boolean);
    return new Response(csv(reportCsv(r, sheet, hide)), { headers: {
      'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="gx-ce-report-${sheet}-${r.summary.from}-to-${r.summary.to}.csv"`, 'Cache-Control': 'private, no-store',
    } });
  }
  const data = sheet === 'summary' ? { summary: r.summary, measures: summaryRows(r) } : sheet === 'user' ? { byUser: r.byUser } : { byCourse: r.byCourse };
  return ok({ sheet, from: r.summary.from, to: r.summary.to, practices, ...data });
});
