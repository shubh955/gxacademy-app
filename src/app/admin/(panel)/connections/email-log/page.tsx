import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { fmtDateTime } from '@/lib/util';
import { PageHead } from '@/components/admin/Page';
import LogTable from '@/components/admin/LogTable';

export const dynamic = 'force-dynamic';

export default async function EmailLog() {
  await requireAdmin('connections');
  const rows = await db.emailLog.findMany({ orderBy: { createdAt: 'desc' }, take: 2000 });
  return (
    <>
      <PageHead title="Email log" back={{ href: '/admin/connections', label: 'Connections' }} sub="Every email the system sent. Password and login links are hidden in the stored copy." />
      <LogTable csvName="email-log" titleKeys={['subject']}
        rows={rows.map(r => ({ ...r, when: fmtDateTime(r.createdAt), whenSort: r.createdAt.toISOString() }))}
        columns={[{ key: 'when', label: 'When (Sydney)', kind: 'nowrap', sortKey: 'whenSort' }, { key: 'to', label: 'To' }, { key: 'template', label: 'Template' }, { key: 'subject', label: 'Subject' }, { key: 'status', label: 'Status', kind: 'pill' }]}
        details={[{ key: 'body', label: 'Message', pre: true }]}
        filters={[{ key: 'template', label: 'Template', options: [...new Set(rows.map(r => r.template))].map(t => ({ value: t, label: t })) }, { key: 'status', label: 'Status', options: ['sent', 'failed', 'queued'].map(s => ({ value: s, label: s })) }]} />
    </>
  );
}
