import { crudCollection } from '@/lib/admin/crud';
import { speakers } from '@/lib/admin/tables';

const r = crudCollection(speakers);
export const GET = r.GET;
export const POST = r.POST;
