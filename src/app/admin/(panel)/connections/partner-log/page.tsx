import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { fmtDateTime } from '@/lib/util';
import { PageHead } from '@/components/admin/Page';
import LogTable from '@/components/admin/LogTable';

export const dynamic = 'force-dynamic';

export default async function PartnerLog() {
  await requireAdmin('connections');
  const rows = await db.partnerRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 2000 });
  return (
    <>
      <PageHead title="Partner requests" back={{ href: '/admin/connections', label: 'Connections' }} sub="Calls between the CPD Library and Let's Talk Vet / the CRM (in = they called us, out = we called them)." />
      <LogTable csvName="partner-requests" titleKeys={['direction', 'endpoint']}
        rows={rows.map(r => ({ ...r, when: fmtDateTime(r.createdAt), whenSort: r.createdAt.toISOString(), result: r.ok ? 'ok' : 'failed' }))}
        columns={[{ key: 'when', label: 'When (Sydney)', kind: 'nowrap', sortKey: 'whenSort' }, { key: 'direction', label: 'Direction' }, { key: 'endpoint', label: 'Endpoint' }, { key: 'status', label: 'HTTP', kind: 'num' }, { key: 'result', label: 'Result', kind: 'pill' }]}
        details={[{ key: 'request', label: 'Request', json: true }, { key: 'response', label: 'Response', json: true }]}
        filters={[{ key: 'direction', label: 'Direction', options: [{ value: 'in', label: 'In' }, { value: 'out', label: 'Out' }] }, { key: 'result', label: 'Result', options: [{ value: 'ok', label: 'OK' }, { value: 'failed', label: 'Failed' }] }]} />
    </>
  );
}
