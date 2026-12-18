import { crudCollection } from '@/lib/admin/crud';
import { badges } from '@/lib/admin/tables';

const r = crudCollection(badges);
export const GET = r.GET;
export const POST = r.POST;
