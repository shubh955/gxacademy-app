import { crudItem } from '@/lib/admin/crud';
import { speakers } from '@/lib/admin/tables';

const r = crudItem(speakers);
export const GET = r.GET;
export const PATCH = r.PATCH;
export const DELETE = r.DELETE;
