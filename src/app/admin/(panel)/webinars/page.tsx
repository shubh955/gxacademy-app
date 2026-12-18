import Link from 'next/link';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { getSetting } from '@/lib/settings';
import { webinarStatus } from '@/lib/webinars';
import { fmtDateTime } from '@/lib/util';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import WebinarsTable from './WebinarsTable';

export const dynamic = 'force-dynamic';

export default async function Webinars() {
  const u = await requireAdmin('webinars');
  const [rows, override] = await Promise.all([
    db.webinar.findMany({ include: { speaker: true, liveCourse: true, _count: { select: { attendance: true, unmatched: { where: { resolvedTo: null } } } } }, orderBy: { startsAt: 'desc' } }),
    getSetting('live_override_webinar'),
  ]);
  const edit = canEdit(u.role, 'webinars');
  return (
    <>
      <PageHead title="Webinars" sub="Live webinars. Attendance comes from BigMarker (matched by email) and gives 1 structured CE point and a certificate."
        actions={edit ? <Link href="/admin/webinars/new" className="a-btn a-btn-gold">Add webinar</Link> : null} />
      <ViewOnly show={!edit} />
      <WebinarsTable rows={rows.map(w => ({
        id: w.id, title: w.title, when: fmtDateTime(w.startsAt), whenSort: w.startsAt.toISOString(), speaker: w.speaker?.name || '', liveCourse: w.liveCourse?.title || '',
        state: w.deletedAt ? 'deleted' : w.status === 'draft' ? 'draft' : webinarStatus(w, override), attendance: w._count.attendance, unmatched: w._count.unmatched,
        points: w.points, lastSync: w.lastSyncAt ? fmtDateTime(w.lastSyncAt) : 'Never',
      }))} />
    </>
  );
}
