import { crudItem } from '@/lib/admin/crud';
import { liveCourses } from '@/lib/admin/tables';

const r = crudItem(liveCourses);
export const GET = r.GET;
export const PATCH = r.PATCH;
export const DELETE = r.DELETE;
