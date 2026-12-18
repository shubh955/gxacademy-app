import { crudCollection } from '@/lib/admin/crud';
import { categories } from '@/lib/admin/tables';

const r = crudCollection(categories);
export const GET = r.GET;
export const POST = r.POST;
