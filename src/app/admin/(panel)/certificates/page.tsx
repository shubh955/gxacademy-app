import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit, level } from '@/lib/permissions';
import { fmtDate } from '@/lib/util';
import { userScope } from '@/lib/admin/scope';
import { PageHead } from '@/components/admin/Page';
import CertificatesScreen from './CertificatesScreen';

export const dynamic = 'force-dynamic';

export default async function Certificates() {
  const u = await requireAdmin('users');
  const [certs, badges] = await Promise.all([
    db.certificate.findMany({ where: { user: userScope(u) }, include: { user: { select: { id: true, displayName: true, email: true } } }, orderBy: { createdAt: 'desc' } }),
    db.badge.findMany({ include: { users: { where: { user: userScope(u) }, include: { user: { select: { id: true, displayName: true } } }, orderBy: { awardedAt: 'desc' } } }, orderBy: { id: 'asc' } }),
  ]);
  return (
    <>
      <PageHead title="Certificates & badges" sub="Certificates are issued automatically when a lecture or webinar is completed. A revoked certificate no longer opens." />
      <CertificatesScreen canEditCerts={canEdit(u.role, 'users')} canEditBadges={level(u.role, 'rules') === 'full'}
        certs={certs.map(c => ({ id: c.id, number: c.number, userId: c.user.id, user: c.user.displayName, email: c.user.email, title: c.title, type: c.sourceType, points: c.points, issued: c.issuedOn, issuedLabel: fmtDate(c.issuedOn), status: c.revokedAt ? 'revoked' : 'active' }))}
        badges={badges.map(b => ({ id: b.id, name: b.name, description: b.description, icon: b.icon, rule: b.rule, threshold: b.threshold, holders: b.users.length, holderNames: b.users.map(x => x.user.displayName).join(', ') }))} />
    </>
  );
}
