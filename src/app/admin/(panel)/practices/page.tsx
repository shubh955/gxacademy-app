import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { practiceScope, isScoped } from '@/lib/admin/scope';
import { PageHead } from '@/components/admin/Page';
import PracticesTable from './PracticesTable';

export const dynamic = 'force-dynamic';

export default async function Practices() {
  const u = await requireAdmin('practices');
  const rows = await db.practice.findMany({ where: practiceScope(u), include: { _count: { select: { members: true, courses: true } } }, orderBy: { name: 'asc' } });
  return (
    <>
      <PageHead title="Practices" sub={isScoped(u, 'practices') ? 'GreenCross practices.' : 'All practices and partner brands.'} />
      <PracticesTable canEdit={canEdit(u.role, 'practices')} scoped={isScoped(u, 'practices')} rows={rows.map(p => ({
        id: p.id, name: p.name, brand: p.brand, state: p.state, seats: p.seats, members: p._count.members, courses: p._count.courses,
        subscriptionStatus: p.subscriptionStatus, ltvId: p.ltvId || '', status: p.deletedAt ? 'deleted' : 'active',
      }))} />
    </>
  );
}
