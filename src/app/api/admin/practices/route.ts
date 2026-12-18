import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin } from '@/lib/api';
import { audit } from '@/lib/audit';
import { practiceScope, isScoped, GC_BRAND } from '@/lib/admin/scope';
import { PracticeS } from '@/lib/admin/schemas';

export const GET = handler(async () => {
  const u = await apiAdmin('practices');
  return ok({ practices: await db.practice.findMany({ where: { deletedAt: null, ...practiceScope(u) }, orderBy: { name: 'asc' } }) });
});
export const POST = handler(async (req: Request) => {
  const u = await apiAdmin('practices', true);
  const b = await body(req, PracticeS);
  const p = await db.practice.create({ data: { ...(b as { name: string }), brand: isScoped(u, 'practices') ? GC_BRAND : b.brand, ltvId: b.ltvId || null } });
  await audit(u, 'create', 'practice', p.id, `Created practice ${p.name}`, undefined, p);
  return ok({ practice: p }, 201);
});
