// User activity events (filter by type, user, dates). ?format=csv downloads a CSV file.
import { db } from '@/lib/db';
import { handler, ok, apiAdmin } from '@/lib/api';
import { csv, fmtDateTime } from '@/lib/util';
import { userScope } from '@/lib/admin/scope';

export const GET = handler(async (req: Request) => {
  const u = await apiAdmin('users');
  const p = new URL(req.url).searchParams;
  const from = p.get('from'), to = p.get('to'), type = p.get('type') || undefined, userId = Number(p.get('userId')) || undefined;
  const rows = await db.activityEvent.findMany({
    where: {
      type, userId, user: userScope(u),
      createdAt: { gte: from ? new Date(from + 'T00:00:00+11:00') : undefined, lte: to ? new Date(to + 'T23:59:59+10:00') : undefined },
    },
    include: { user: { select: { id: true, displayName: true, email: true } } }, orderBy: { createdAt: 'desc' }, take: 5000,
  });
  if (p.get('format') === 'csv') {
    const body = csv([['When (Sydney)', 'User', 'Email', 'Event', 'About', 'Details'], ...rows.map(r => [fmtDateTime(r.createdAt), r.user.displayName, r.user.email, r.type, `${r.refType} ${r.refId}`.trim(), r.meta])]);
    return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="activity.csv"' } });
  }
  return ok({ events: rows });
});
