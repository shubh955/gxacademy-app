import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import CrudScreen from '@/components/admin/CrudScreen';

export const dynamic = 'force-dynamic';

export default async function Redirects() {
  const u = await requireAdmin('pages');
  const rows = await db.redirect.findMany({ orderBy: { fromPath: 'asc' } });
  const edit = canEdit(u.role, 'pages');
  return (
    <>
      <PageHead title="Redirects" sub="Old addresses that send visitors to a new page. Changes apply within 30 seconds." />
      <ViewOnly show={!edit} />
      <CrudScreen endpoint="/api/admin/redirects" noun="redirect" canEdit={edit} csvName="redirects"
        rows={rows.map(r => ({ ...r, status: r.active ? 'active' : 'off' }))}
        columns={[{ key: 'fromPath', label: 'From', kind: 'code' }, { key: 'toPath', label: 'To', kind: 'code' }, { key: 'code', label: 'Type', kind: 'num' }, { key: 'status', label: 'Status', kind: 'pill' }, { key: 'hits', label: 'Hits', kind: 'num' }]}
        filters={[{ key: 'status', label: 'Status', options: [{ value: 'active', label: 'Active' }, { value: 'off', label: 'Off' }] }]}
        defaults={{ code: '301', active: true }}
        fields={[
          { name: 'fromPath', label: 'From', required: true, help: 'e.g. /old-page' }, { name: 'toPath', label: 'To', required: true, help: '/new-page or https://…' },
          { name: 'code', label: 'Type', type: 'select', options: [{ value: '301', label: '301 – moved for good' }, { value: '302', label: '302 – temporary' }] },
          { name: 'active', label: 'Active', type: 'checkbox' },
        ]} />
    </>
  );
}
