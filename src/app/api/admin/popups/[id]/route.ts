import { crudItem } from '@/lib/admin/crud';
import { popups } from '@/lib/admin/tables';

const r = crudItem(popups);
export const GET = r.GET;
export const PATCH = r.PATCH;
export const DELETE = r.DELETE;
