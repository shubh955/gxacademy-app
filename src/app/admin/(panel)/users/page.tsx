import Link from 'next/link';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit, level } from '@/lib/permissions';
import { fmtDateTime, sydDate, ROLE_NAMES } from '@/lib/util';
import { userScope, practiceScope } from '@/lib/admin/scope';
import { PageHead } from '@/components/admin/Page';
import UsersTable from './UsersTable';

export const dynamic = 'force-dynamic';

export default async function Users() {
  const u = await requireAdmin('users');
  const [users, practices] = await Promise.all([
    db.user.findMany({ where: userScope(u), include: { memberships: { include: { practice: true } } }, orderBy: { lastName: 'asc' } }),
    db.practice.findMany({ where: { deletedAt: null, ...practiceScope(u) }, orderBy: { name: 'asc' } }),
  ]);
  const rows = users.map(x => ({
    id: x.id, name: x.displayName, email: x.email, role: x.role, roleName: ROLE_NAMES[x.role] || x.role,
    status: x.deletedAt ? 'deleted' : x.status, practice: x.memberships.map(m => m.practice.name).join(', '),
    practiceIds: x.memberships.map(m => m.practiceId), leader: x.memberships.some(m => m.isLeader), jobTitle: x.jobTitle,
    lastLogin: x.lastLoginAt ? fmtDateTime(x.lastLoginAt) : 'Never', lastLoginSort: x.lastLoginAt ? x.lastLoginAt.toISOString() : '', created: sydDate(x.createdAt),
  }));
  return (
    <>
      <PageHead title="Users" sub={level(u.role, 'users') === 'scoped' ? 'Members of GreenCross practices.' : 'Everyone with an account.'}
        actions={canEdit(u.role, 'users') ? <Link href="/admin/users/new" className="a-btn a-btn-gold">Add user</Link> : null} />
      <UsersTable rows={rows} practices={practices.map(p => ({ value: String(p.id), label: p.name }))} />
    </>
  );
}
