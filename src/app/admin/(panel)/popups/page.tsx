import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import CrudScreen from '@/components/admin/CrudScreen';

export const dynamic = 'force-dynamic';

export default async function Popups() {
  const u = await requireAdmin('pages');
  const rows = await db.popup.findMany({ orderBy: { id: 'asc' } });
  const edit = canEdit(u.role, 'pages');
  return (
    <>
      <PageHead title="Pop-ups" sub="Messages shown once on a page (for example new content or events)." />
      <ViewOnly show={!edit} />
      <CrudScreen endpoint="/api/admin/popups" noun="pop-up" canEdit={edit}
        rows={rows.map(r => ({ ...r, status: r.active ? 'active' : 'off' }))}
        columns={[{ key: 'title', label: 'Title' }, { key: 'showOn', label: 'Shown on', kind: 'code' }, { key: 'status', label: 'Status', kind: 'pill' }]}
        defaults={{ showOn: '/', active: false }}
        fields={[{ name: 'title', label: 'Title', required: true, wide: true }, { name: 'body', label: 'Message', type: 'rich' }, { name: 'showOn', label: 'Shown on page', help: 'e.g. / for the home page' }, { name: 'active', label: 'Active', type: 'checkbox' }]} />
    </>
  );
}
