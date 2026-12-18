import { crudCollection } from '@/lib/admin/crud';
import { popups } from '@/lib/admin/tables';

const r = crudCollection(popups);
export const GET = r.GET;
export const POST = r.POST;
