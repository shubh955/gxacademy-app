import { db } from './db';
import type { CurrentUser } from './auth';
import { canView } from './permissions';
import { ROLE_NAMES, initials } from './util';

/** Main menu from the database (Admin › Menus). */
export async function mainMenu() {
  const rows = await db.menuItem.findMany({ where: { menu: 'main' }, orderBy: { sortOrder: 'asc' } });
  return rows.filter(r => !r.parentId).map(r => ({
    label: r.label, url: r.url,
    children: rows.filter(c => c.parentId === r.id).map(c => ({ label: c.label, url: c.url })),
  }));
}

export async function assignedCourseIds(u: NonNullable<CurrentUser>) {
  if (!u.practice) return [];
  const rows = await db.practiceCourse.findMany({ where: { practiceId: u.practice.id, course: { status: 'published', deletedAt: null } } });
  return rows.map(r => r.courseId);
}

/** User menu, as on the current site. Items the user cannot use are hidden (the server checks again). */
export async function userLinks(u: NonNullable<CurrentUser>) {
  const L: { label: string; url?: string; action?: 'ltv' | 'logout' }[] = [
    { label: 'My CE Dashboard', url: '/my-ce-dashboard' }, { label: 'Continue Watching', url: '/continue-watching' },
  ];
  if ((await assignedCourseIds(u)).length) L.push({ label: 'Assigned To Me', url: '/assigned-to-me' });
  L.push({ label: 'My Profile', url: '/my-profile' }, { label: 'My Account', action: 'ltv' });
  if (u.isLeader) L.push({ label: 'Manage Members', url: '/manage-members' });
  if (canView(u.role, 'reports')) L.push({ label: 'GX CE Report', url: '/gx-ce-report' });
  if (u.isAdmin) L.push({ label: 'Admin Panel', url: '/admin' });
  L.push({ label: 'Logout', action: 'logout' });
  return L;
}

export function headerUser(u: CurrentUser) {
  if (!u) return null;
  return { firstName: u.firstName, displayName: u.displayName, roleName: ROLE_NAMES[u.role] + (u.isLeader ? ' · Practice leader' : ''), initials: initials(u.displayName) };
}
