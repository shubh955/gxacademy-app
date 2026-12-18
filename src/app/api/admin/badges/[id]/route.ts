import { crudItem } from '@/lib/admin/crud';
import { badges } from '@/lib/admin/tables';

const r = crudItem(badges);
export const GET = r.GET;
export const PATCH = r.PATCH;
export const DELETE = r.DELETE;
