import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { PageHead, ViewOnly } from '@/components/admin/Page';
import CrudScreen from '@/components/admin/CrudScreen';

export const dynamic = 'force-dynamic';
const MENUS = [{ value: 'main', label: 'Main menu' }, { value: 'user', label: 'User menu' }, { value: 'footer', label: 'Footer' }];

export default async function Menus() {
  const u = await requireAdmin('pages');
  const rows = await db.menuItem.findMany({ orderBy: [{ menu: 'asc' }, { sortOrder: 'asc' }] });
  // Show as a tree: each top-level item followed by its children.
  const ordered = rows.filter(r => !r.parentId).flatMap(p => [p, ...rows.filter(c => c.parentId === p.id)]);
  const orphans = rows.filter(r => !ordered.includes(r));
  const edit = canEdit(u.role, 'pages');
  return (
    <>
      <PageHead title="Menus" sub="Main menu of the website. Child items show as a drop-down under their parent (two levels)." />
      <ViewOnly show={!edit} />
      <CrudScreen endpoint="/api/admin/menus" noun="menu item" canEdit={edit} csvName="menu"
        rows={[...ordered, ...orphans].map((r, i) => ({ ...r, pos: i, tree: (r.parentId ? '    └ ' : '') + r.label, parent: rows.find(p => p.id === r.parentId)?.label || '' }))}
        columns={[{ key: 'tree', label: 'Label', className: 'nowrap' }, { key: 'url', label: 'Address', kind: 'code' }, { key: 'menu', label: 'Menu' }, { key: 'parent', label: 'Parent' }, { key: 'sortOrder', label: 'Order', kind: 'num' }, { key: 'roles', label: 'Shown to' }]}
        filters={[{ key: 'menu', label: 'Menu', options: MENUS }]}
        defaults={{ menu: 'main', sortOrder: 0, parentId: '' }}
        deleteMessage="Delete this menu item? Child items move to the top level."
        fields={[
          { name: 'label', label: 'Label', required: true }, { name: 'url', label: 'Address', required: true, help: '/page or https://…' },
          { name: 'menu', label: 'Menu', type: 'select', options: MENUS },
          { name: 'parentId', label: 'Parent', type: 'select', options: [{ value: '', label: 'None (top level)' }, ...rows.filter(r => !r.parentId).map(r => ({ value: String(r.id), label: `${r.label} (${r.menu})` }))] },
          { name: 'sortOrder', label: 'Order', type: 'number' }, { name: 'roles', label: 'Shown to', help: 'Empty = everyone. Or a comma list of roles, practice_leader, report.' },
        ]} />
    </>
  );
}
