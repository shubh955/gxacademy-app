import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { level } from '@/lib/permissions';
import { fmtDateTime } from '@/lib/util';
import { PageHead } from '@/components/admin/Page';
import RegistrationsTable from './RegistrationsTable';

export const dynamic = 'force-dynamic';

export default async function Registrations() {
  const u = await requireAdmin('users');
  if (level(u.role, 'users') !== 'full') redirect('/admin/no-access');
  const [users, entries] = await Promise.all([
    db.user.findMany({ where: { status: 'pending', deletedAt: null }, orderBy: { createdAt: 'asc' } }),
    db.formEntry.findMany({ where: { form: 'register' }, orderBy: { createdAt: 'desc' } }),
  ]);
  const parsed = entries.map(e => { try { return { ...JSON.parse(e.data), at: e.createdAt }; } catch { return null; } }).filter(Boolean) as Record<string, any>[];
  const rows = users.map(x => {
    const fe = parsed.find(d => d.userId === x.id || String(d.email || '').toLowerCase() === x.email) || {};
    return { id: x.id, name: x.displayName, email: x.email, jobTitle: x.jobTitle, profession: x.profession, phone: x.phone, city: x.city, practice: String(fe.practice || ''), registered: fmtDateTime(x.createdAt) };
  });
  return (
    <>
      <PageHead title="Registrations" sub="New sign-ups waiting for approval. Approving sends a welcome email; rejecting removes the account (it can be restored from Users)." />
      <RegistrationsTable rows={rows} />
    </>
  );
}
