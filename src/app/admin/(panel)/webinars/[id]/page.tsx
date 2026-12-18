import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { eventUrl, fmtDateTime, sydTzName } from '@/lib/util';
import { dateToSydLocal } from '@/lib/admin/time';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import { Pill } from '@/components/admin/pill';
import WebinarForm from '../WebinarForm';
import Attendance from './Attendance';
import { webinarOptions } from '../load';

export const dynamic = 'force-dynamic';

export default async function WebinarPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireAdmin('webinars');
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const w = await db.webinar.findUnique({ where: { id }, include: {
    attendance: { include: { user: { select: { id: true, displayName: true, email: true } } }, orderBy: { joinedAt: 'desc' } },
    unmatched: { orderBy: { createdAt: 'desc' } },
  } });
  if (!w) notFound();
  const certs = await db.certificate.findMany({ where: { sourceType: 'webinar', sourceId: String(id) } });
  const resolvedUsers = await db.user.findMany({ where: { id: { in: w.unmatched.map(x => x.resolvedTo!).filter(Boolean) } }, select: { id: true, displayName: true } });
  const edit = canEdit(u.role, 'webinars');
  return (
    <>
      <PageHead title={w.title} back={{ href: '/admin/webinars', label: 'Webinars' }}
        sub={<>{fmtDateTime(w.startsAt)} {sydTzName(w.startsAt)} · <a href={eventUrl(w.slug)} target="_blank">{eventUrl(w.slug)}</a> {w.deletedAt && <Pill kind="bad">deleted</Pill>}</>} />
      <ViewOnly show={!edit} />
      <WebinarForm canEdit={edit} {...await webinarOptions()} webinar={{ ...w, startsAt: dateToSydLocal(w.startsAt), deleted: !!w.deletedAt }} />
      <Attendance webinarId={w.id} canEdit={edit} lastSync={w.lastSyncAt ? fmtDateTime(w.lastSyncAt) : 'Never'}
        rows={w.attendance.map(a => ({ userId: a.userId, name: a.user.displayName, email: a.user.email, minutes: a.minutes, source: a.source, joined: fmtDateTime(a.joinedAt), certificate: certs.find(c => c.userId === a.userId)?.number || '' }))}
        unmatched={w.unmatched.map(x => ({ id: x.id, email: x.email, name: x.name, minutes: x.minutes, linkedTo: resolvedUsers.find(r => r.id === x.resolvedTo)?.displayName || '', at: fmtDateTime(x.createdAt) }))} />
    </>
  );
}
