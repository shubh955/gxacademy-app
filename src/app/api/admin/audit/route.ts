// Audit log (filter by action, entity, user).
import { db } from '@/lib/db';
import { handler, ok, apiAdmin } from '@/lib/api';

export const GET = handler(async (req: Request) => {
  await apiAdmin('audit');
  const p = new URL(req.url).searchParams;
  return ok({ rows: await db.auditLog.findMany({
    where: { action: p.get('action') || undefined, entity: p.get('entity') || undefined, userId: Number(p.get('userId')) || undefined },
    orderBy: { createdAt: 'desc' }, take: Math.min(Number(p.get('take')) || 500, 5000),
  }) });
});
