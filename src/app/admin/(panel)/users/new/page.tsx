import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { canEdit, canAssignRole } from '@/lib/permissions';
import { ROLE_NAMES } from '@/lib/util';
import { practiceScope, isScoped } from '@/lib/admin/scope';
import { PageHead } from '@/components/admin/Page';
import UserForm from '../UserForm';

export const dynamic = 'force-dynamic';

export default async function NewUser() {
  const u = await requireAdmin('users');
  if (!canEdit(u.role, 'users')) redirect('/admin/users');
  const practices = await db.practice.findMany({ where: { deletedAt: null, ...practiceScope(u) }, orderBy: { name: 'asc' } });
  const roles = Object.entries(ROLE_NAMES).filter(([r]) => canAssignRole(u.role, r)).map(([value, label]) => ({ value, label }));
  return (
    <>
      <PageHead title="Add user" back={{ href: '/admin/users', label: 'Users' }} />
      <UserForm mode="create" roles={roles} practiceRequired={isScoped(u)} practices={practices.map(p => ({ value: p.id, label: p.name }))} />
    </>
  );
}
