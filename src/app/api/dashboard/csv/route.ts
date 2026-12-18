// CSV download of one CE dashboard tab for the signed-in user.
import { handler, apiUser } from '@/lib/api';
import { csv } from '@/lib/util';
import { dashboardCsv, pickTab, pickYear } from '@/lib/account';

export const GET = handler(async (req: Request) => {
  const u = await apiUser();
  const q = new URL(req.url).searchParams;
  const year = pickYear(q.get('year')), tab = pickTab(q.get('tab'));
  const rows = await dashboardCsv(u.id, year, tab);
  return new Response(csv(rows), { headers: {
    'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ce-${tab}-${year}.csv"`, 'Cache-Control': 'private, no-store',
  } });
});
