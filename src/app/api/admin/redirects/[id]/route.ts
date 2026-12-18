import { crudItem } from '@/lib/admin/crud';
import { redirects } from '@/lib/admin/tables';

const r = crudItem(redirects);
export const GET = r.GET;
export const PATCH = r.PATCH;
export const DELETE = r.DELETE;
