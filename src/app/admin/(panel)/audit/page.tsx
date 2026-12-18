import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { fmtDateTime } from '@/lib/util';
import { PageHead } from '@/components/admin/Page';
import LogTable from '@/components/admin/LogTable';

export const dynamic = 'force-dynamic';

export default async function Audit() {
  await requireAdmin('audit');
  const rows = await db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 3000 });
  const uniq = (k: 'action' | 'entity' | 'userName') => [...new Set(rows.map(r => r[k]))].sort().map(v => ({ value: v, label: v }));
  return (
    <>
      <PageHead title="Audit log" sub="Every change made in the admin panel: who, what and when, with the record before and after. Click a row for details." />
      <LogTable csvName="audit-log" rows={rows.map(r => ({ ...r, when: fmtDateTime(r.createdAt), whenSort: r.createdAt.toISOString(), target: `${r.entity} ${r.entityId}`.trim() }))}
        titleKeys={['action', 'target']}
        columns={[{ key: 'when', label: 'When (Sydney)', kind: 'nowrap', sortKey: 'whenSort' }, { key: 'userName', label: 'Who' }, { key: 'action', label: 'Action' }, { key: 'target', label: 'Record' }, { key: 'summary', label: 'Summary' }]}
        details={[{ key: 'before', label: 'Before', json: true }, { key: 'after', label: 'After', json: true }]}
        filters={[{ key: 'action', label: 'Action', options: uniq('action') }, { key: 'entity', label: 'Record type', options: uniq('entity') }, { key: 'userName', label: 'Who', options: uniq('userName') }]} />
    </>
  );
}
