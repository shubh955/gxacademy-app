// Every admin page sits inside this layout: only admin roles get in (subscribers go to /admin/no-access).
import { requireAdmin } from '@/lib/auth';
import { navFor } from '@/lib/admin/nav';
import { ROLE_NAMES, initials } from '@/lib/util';
import Shell from '@/components/admin/Shell';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const u = await requireAdmin();
  return (
    <Shell nav={navFor(u.role)} user={{ name: u.displayName, role: ROLE_NAMES[u.role] || u.role, initials: initials(u.displayName) }}>
      {children}
    </Shell>
  );
}
