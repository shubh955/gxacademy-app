import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { fmtDateTime } from '@/lib/util';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import CrudScreen from '@/components/admin/CrudScreen';

export const dynamic = 'force-dynamic';

export default async function Pages() {
  const u = await requireAdmin('pages');
  const rows = await db.page.findMany({ orderBy: { title: 'asc' } });
  const edit = canEdit(u.role, 'pages');
  return (
    <>
      <PageHead title="Pages" sub="Content of the public pages (FAQ, Terms, Privacy, Contact …). The page at /faq shows the page with slug “faq”. Set a page to Draft to hide it." />
      <ViewOnly show={!edit} />
      <CrudScreen endpoint="/api/admin/pages" noun="page" canEdit={edit} canDelete={false} csvName="pages"
        rows={rows.map(r => ({ ...r, updated: fmtDateTime(r.updatedAt), address: '/' + r.slug }))}
        columns={[{ key: 'title', label: 'Title' }, { key: 'address', label: 'Address', kind: 'link' }, { key: 'status', label: 'Status', kind: 'pill' }, { key: 'seoTitle', label: 'SEO title' }, { key: 'updated', label: 'Updated', className: 'nowrap' }]}
        defaults={{ status: 'draft' }}
        fields={[
          { name: 'title', label: 'Title', required: true }, { name: 'slug', label: 'Slug (address)', required: true, help: 'e.g. faq → /faq' },
          { name: 'body', label: 'Content', type: 'rich' },
          { name: 'seoTitle', label: 'SEO title', help: 'Shown in search results and the browser tab.' },
          { name: 'status', label: 'Status', type: 'select', options: [{ value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft (hidden)' }] },
          { name: 'seoDescription', label: 'SEO description', type: 'textarea' },
        ]} />
    </>
  );
}
