// Admin panel styles. The access check is in (panel)/layout.tsx so that /admin/no-access
// (which subscribers are sent to) can still be shown.
import './admin.css';

export const metadata = { title: 'Admin' };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
