// Admin sidebar. Items a role cannot view are left out (the server checks again on every page and API call).
import { canView, level, type Area } from '@/lib/permissions';

export type NavItem = { label: string; href: string; area?: Area; fullOnly?: boolean };
export type NavGroup = { title: string; items: NavItem[] };

const GROUPS: NavGroup[] = [
  { title: 'Overview', items: [{ label: 'Dashboard', href: '/admin' }] },
  { title: 'People', items: [
    { label: 'Users', href: '/admin/users', area: 'users' },
    { label: 'Registrations', href: '/admin/registrations', area: 'users', fullOnly: true },
    { label: 'Practices', href: '/admin/practices', area: 'practices' },
    { label: 'User activity', href: '/admin/activity', area: 'users' },
  ] },
  { title: 'Content', items: [
    { label: 'Courses', href: '/admin/courses', area: 'courses' },
    { label: 'Quizzes', href: '/admin/quizzes', area: 'courses' },
    { label: 'Categories', href: '/admin/categories', area: 'courses' },
    { label: 'Speakers', href: '/admin/speakers', area: 'courses' },
    { label: 'Webinars', href: '/admin/webinars', area: 'webinars' },
    { label: 'Live courses', href: '/admin/live-courses', area: 'webinars' },
  ] },
  { title: 'CE', items: [
    { label: 'External CE', href: '/admin/external-ce', area: 'external' },
    { label: 'CE rules & settings', href: '/admin/rules', area: 'rules' },
    { label: 'CE reports', href: '/admin/reports', area: 'reports' },
    { label: 'Certificates & badges', href: '/admin/certificates', area: 'users' },
  ] },
  { title: 'Website', items: [
    { label: 'Pages', href: '/admin/pages', area: 'pages' },
    { label: 'Menus', href: '/admin/menus', area: 'pages' },
    { label: 'Redirects', href: '/admin/redirects', area: 'pages' },
    { label: 'Pop-ups', href: '/admin/popups', area: 'pages' },
  ] },
  { title: 'System', items: [
    { label: 'Connections', href: '/admin/connections', area: 'connections' },
    { label: 'Partner requests', href: '/admin/connections/partner-log', area: 'connections' },
    { label: 'Email log', href: '/admin/connections/email-log', area: 'connections' },
    { label: 'Audit log', href: '/admin/audit', area: 'audit' },
  ] },
];

export function navFor(role: string): NavGroup[] {
  return GROUPS.map(g => ({
    title: g.title,
    items: g.items.filter(i => !i.area || (i.fullOnly ? level(role, i.area) === 'full' : canView(role, i.area))),
  })).filter(g => g.items.length);
}
