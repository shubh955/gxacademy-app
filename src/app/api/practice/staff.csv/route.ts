// Practice leaders: CSV of their own practice's staff and CE totals for the current CE year.
import { handler, apiUser } from '@/lib/api';
import { csv } from '@/lib/util';
import { requireLeader, staffCsv, pickYear } from '@/lib/account';

export const GET = handler(async (req: Request) => {
  const u = await apiUser();
  const p = requireLeader(u);
  const year = pickYear(new URL(req.url).searchParams.get('year'));
  return new Response(csv(await staffCsv(p.id, year)), { headers: {
    'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="practice-staff-${year}.csv"`, 'Cache-Control': 'private, no-store',
  } });
});
