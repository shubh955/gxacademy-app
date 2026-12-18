import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { fmtDateTime, sydDate, ROLE_NAMES } from '@/lib/util';
import { userScope } from '@/lib/admin/scope';
import { PageHead } from '@/components/admin/Page';
import ActivityScreen from './ActivityScreen';

export const dynamic = 'force-dynamic';

export default async function Activity() {
  const u = await requireAdmin('users');
  const scope = userScope(u);
  const since = new Date(Date.now() - 30 * 864e5);
  const [users, events, recent] = await Promise.all([
    db.user.findMany({ where: { deletedAt: null, status: { not: 'pending' }, ...scope }, include: { memberships: { include: { practice: true } } }, orderBy: { lastName: 'asc' } }),
    db.activityEvent.findMany({ where: { user: scope }, include: { user: { select: { id: true, displayName: true, email: true } } }, orderBy: { createdAt: 'desc' }, take: 2000 }),
    db.activityEvent.groupBy({ by: ['userId'], where: { createdAt: { gte: since }, user: scope }, _count: { _all: true } }),
  ]);
  const cnt = new Map(recent.map(r => [r.userId, r._count._all]));
  return (
    <>
      <PageHead title="User activity" sub="Who is logging in and learning. Events include logins, lectures started and completed, quizzes, webinars, downloads and session ends." />
      <ActivityScreen
        users={users.map(x => ({
          id: x.id, name: x.displayName, email: x.email, role: ROLE_NAMES[x.role], practice: x.memberships[0]?.practice.name || '',
          lastLogin: x.lastLoginAt ? fmtDateTime(x.lastLoginAt) : 'Never', lastLoginSort: x.lastLoginAt?.toISOString() || '',
          group: !x.lastLoginAt ? 'never' : x.lastLoginAt >= since ? 'recent' : 'inactive', events30: cnt.get(x.id) || 0,
        }))}
        events={events.map(e => ({ id: e.id, userId: e.user.id, user: e.user.displayName, email: e.user.email, type: e.type, ref: e.refType ? `${e.refType} ${e.refId}` : '', meta: e.meta === '{}' ? '' : e.meta, legacy: e.legacy, at: fmtDateTime(e.createdAt), atSort: e.createdAt.toISOString(), day: sydDate(e.createdAt) }))} />
    </>
  );
}
