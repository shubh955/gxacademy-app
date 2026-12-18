import { crudCollection } from '@/lib/admin/crud';
import { liveCourses } from '@/lib/admin/tables';

const r = crudCollection(liveCourses);
export const GET = r.GET;
export const POST = r.POST;
