import { crudItem } from '@/lib/admin/crud';
import { categories } from '@/lib/admin/tables';

const r = crudItem(categories);
export const GET = r.GET;
export const PATCH = r.PATCH;
export const DELETE = r.DELETE;
