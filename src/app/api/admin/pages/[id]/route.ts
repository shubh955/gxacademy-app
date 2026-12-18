import { crudItem } from '@/lib/admin/crud';
import { pages } from '@/lib/admin/tables';

const r = crudItem(pages);
export const GET = r.GET;
export const PATCH = r.PATCH;
export const DELETE = r.DELETE;
