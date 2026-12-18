import { crudCollection } from '@/lib/admin/crud';
import { pages } from '@/lib/admin/tables';

const r = crudCollection(pages);
export const GET = r.GET;
export const POST = r.POST;
