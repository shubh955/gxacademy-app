import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit, level } from '@/lib/permissions';
import { fmtDate, fmtDateTime } from '@/lib/util';
import { userScope } from '@/lib/admin/scope';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import ExternalScreen from './ExternalScreen';

export const dynamic = 'force-dynamic';

export default async function ExternalCe() {
  const u = await requireAdmin('external');
  const rows = await db.externalCe.findMany({ where: { user: userScope(u, 'external') }, include: { user: { select: { id: true, displayName: true, email: true } } }, orderBy: { createdAt: 'desc' } });
  const reviewers = await db.user.findMany({ where: { id: { in: rows.map(r => r.reviewedById!).filter(Boolean) } }, select: { id: true, displayName: true } });
  const edit = canEdit(u.role, 'external');
  return (
    <>
      <PageHead title="External CE" sub={<>Points learners earned elsewhere. Approved entries add structured points (1 hour = 1 point). {level(u.role, 'external') === 'scoped' && 'Showing GreenCross practices only.'}</>} />
      <ViewOnly show={!edit} />
      <ExternalScreen canEdit={edit} rows={rows.map(r => ({
        id: r.id, userId: r.user.id, user: r.user.displayName, email: r.user.email, title: r.title, venue: r.venue, date: r.date, dateLabel: fmtDate(r.date), hours: r.hours,
        status: r.status, source: r.source, note: r.note, hasFile: !!r.filePath, fileName: r.fileName, added: fmtDateTime(r.createdAt),
        reviewed: r.reviewedAt ? `${reviewers.find(x => x.id === r.reviewedById)?.displayName || 'system'}, ${fmtDateTime(r.reviewedAt)}` : '',
      }))} />
    </>
  );
}
