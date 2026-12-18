import { crudCollection } from '@/lib/admin/crud';
import { menus } from '@/lib/admin/tables';

const r = crudCollection(menus);
export const GET = r.GET;
export const POST = r.POST;
