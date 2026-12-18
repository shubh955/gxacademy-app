// Who can do what (section 9 of the technical document).
// full = view and change; scoped = GreenCross users/practices only; view = read only; none = no access.
export type Level = 'full' | 'scoped' | 'view' | 'none';
export type Area = 'users' | 'practices' | 'courses' | 'webinars' | 'external' | 'rules' | 'reports' | 'pages' | 'connections' | 'audit';

export const MATRIX: Record<string, Record<Area, Level>> = {
  weq_admin: { users: 'full', practices: 'full', courses: 'view', webinars: 'view', external: 'view', rules: 'view', reports: 'view', pages: 'full', connections: 'full', audit: 'full' },
  vet_admin: { users: 'full', practices: 'full', courses: 'full', webinars: 'full', external: 'full', rules: 'full', reports: 'full', pages: 'full', connections: 'view', audit: 'view' },
  gx_admin: { users: 'scoped', practices: 'scoped', courses: 'view', webinars: 'view', external: 'scoped', rules: 'view', reports: 'scoped', pages: 'none', connections: 'none', audit: 'none' },
  subscriber: { users: 'none', practices: 'none', courses: 'none', webinars: 'none', external: 'none', rules: 'none', reports: 'none', pages: 'none', connections: 'none', audit: 'none' },
};

export const ADMIN_ROLES = ['weq_admin', 'vet_admin', 'gx_admin'];
export const isAdminRole = (role: string) => ADMIN_ROLES.includes(role);

export function level(role: string, area: Area): Level {
  return MATRIX[role]?.[area] ?? 'none';
}
export const canView = (role: string, area: Area) => level(role, area) !== 'none';
export const canEdit = (role: string, area: Area) => ['full', 'scoped'].includes(level(role, area));
/** Only roles with 'full' on users may change roles; nobody can create a WEQ Admin except a WEQ Admin. */
export function canAssignRole(actorRole: string, newRole: string): boolean {
  if (level(actorRole, 'users') !== 'full') return newRole === 'subscriber';
  if (newRole === 'weq_admin') return actorRole === 'weq_admin';
  return true;
}
