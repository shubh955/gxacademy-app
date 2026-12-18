import { crudCollection } from '@/lib/admin/crud';
import { redirects } from '@/lib/admin/tables';

const r = crudCollection(redirects);
export const GET = r.GET;
export const POST = r.POST;
