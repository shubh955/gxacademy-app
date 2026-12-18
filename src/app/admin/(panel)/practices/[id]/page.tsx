import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { practiceStaff } from '@/lib/reports';
import { fmtDate, fmtDateTime, pts, sydDate, TYPE_LABELS } from '@/lib/util';
import { practiceScope, isScoped } from '@/lib/admin/scope';
import { PageHead, Card } from '@/components/admin/Page';
import { Pill } from '@/components/admin/pill';
import PracticeForm from '../PracticeForm';
import PracticeDetail from './PracticeDetail';

export const dynamic = 'force-dynamic';

export default async function PracticePage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireAdmin('practices');
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const p = await db.practice.findFirst({ where: { id, ...practiceScope(u) }, include: { invoices: { orderBy: { issuedOn: 'desc' } }, courses: { include: { course: true }, orderBy: { assignedAt: 'desc' } } } });
  if (!p) notFound();
  const [staff, courses] = await Promise.all([
    practiceStaff(id),
    db.course.findMany({ where: { deletedAt: null }, orderBy: { title: 'asc' }, select: { id: true, title: true, type: true } }),
  ]);
  const edit = canEdit(u.role, 'practices');
  return (
    <>
      <PageHead title={p.name} back={{ href: '/admin/practices', label: 'Practices' }} sub={<>{p.brand} · {p.state || 'No state'} · {staff.length} of {p.seats} seats used {p.deletedAt && <Pill kind="bad">deleted</Pill>}</>} />
      <div className="a-cols">
        <div>
          <PracticeDetail practiceId={p.id} canEdit={edit} deleted={!!p.deletedAt}
            members={staff.map(s => ({ ...s, points: pts(s.points), lastLogin: s.lastLogin ? fmtDateTime(s.lastLogin) : 'Never' }))}
            assigned={p.courses.map(c => ({ courseId: c.courseId, title: c.course.title, type: TYPE_LABELS[c.course.type] || c.course.type, assigned: fmtDate(c.assignedAt), due: c.dueOn ? sydDate(c.dueOn) : '' }))}
            courses={courses.map(c => ({ value: c.id, label: `${c.title} (${TYPE_LABELS[c.type]})` }))} />
          <Card title={`Invoices (${p.invoices.length})`} actions={<span className="a-muted a-small">From Let&apos;s Talk Vet (read only)</span>}>
            <table className="a-simple">
              <thead><tr><th>Invoice</th><th>Issued</th><th>Period</th><th className="num">Seats</th><th className="num">Amount</th><th>Status</th></tr></thead>
              <tbody>
                {p.invoices.length === 0 && <tr><td colSpan={6} className="a-muted">No invoices.</td></tr>}
                {p.invoices.map(i => <tr key={i.id}><td>{i.id}</td><td>{fmtDate(i.issuedOn)}</td><td>{i.period}</td><td className="num">{i.seats}</td><td className="num">${i.amount.toFixed(2)}</td><td><Pill kind={i.status === 'Paid' ? 'ok' : 'warn'}>{i.status}</Pill></td></tr>)}
              </tbody>
            </table>
          </Card>
        </div>
        <Card title="Practice details">
          <PracticeForm practice={p} scoped={isScoped(u, 'practices')} readOnly={!edit} />
        </Card>
      </div>
    </>
  );
}
