// Global admin search: users (within the admin's scope) and courses by name.
import Link from 'next/link';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canView } from '@/lib/permissions';
import { TYPE_LABELS, ROLE_NAMES } from '@/lib/util';
import { userScope } from '@/lib/admin/scope';
import { PageHead, Card } from '@/components/admin/Page';

export const dynamic = 'force-dynamic';

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await requireAdmin();
  const q = String((await searchParams).q || '').trim().slice(0, 80);
  const words = q.split(/\s+/).filter(Boolean);
  const users = q && canView(u.role, 'users') ? await db.user.findMany({
    where: { ...userScope(u), AND: words.map(w => ({ OR: [{ displayName: { contains: w } }, { email: { contains: w.toLowerCase() } }, { firstName: { contains: w } }, { lastName: { contains: w } }] })) },
    take: 30, orderBy: { lastName: 'asc' },
  }) : [];
  const courses = q && canView(u.role, 'courses') ? await db.course.findMany({
    where: { AND: words.map(w => ({ OR: [{ title: { contains: w } }, { slug: { contains: w.toLowerCase() } }] })) }, take: 30, orderBy: { title: 'asc' },
  }) : [];
  return (
    <>
      <PageHead title="Search" sub={q ? <>Results for “{q}”</> : 'Type a name or email in the search box above.'} />
      {q && (
        <div className="a-grid2">
          {canView(u.role, 'users') && (
            <Card title={`Users (${users.length})`}>
              <ul className="a-list">
                {users.length === 0 && <li className="a-muted">No users found.</li>}
                {users.map(x => <li key={x.id}><span><Link href={`/admin/users/${x.id}`}>{x.displayName}</Link> <span className="a-muted">{x.email}</span></span><span className="a-muted a-small">{ROLE_NAMES[x.role]}{x.deletedAt ? ' · deleted' : ''}</span></li>)}
              </ul>
            </Card>
          )}
          {canView(u.role, 'courses') && (
            <Card title={`Courses (${courses.length})`}>
              <ul className="a-list">
                {courses.length === 0 && <li className="a-muted">No courses found.</li>}
                {courses.map(c => <li key={c.id}><span><Link href={`/admin/courses/${c.id}`}>{c.title}</Link></span><span className="a-muted a-small">{TYPE_LABELS[c.type]} · {c.status}{c.deletedAt ? ' · deleted' : ''}</span></li>)}
              </ul>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
