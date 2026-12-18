// Small helpers shared by page components.
import { getCurrentUser } from './auth';
import { statusMap } from './learning';
import type { CourseVM } from './catalog';

export async function statusFor(courses: CourseVM[]) {
  const u = await getCurrentUser();
  return u ? await statusMap(u.id, courses.map(c => c.id)) : {};
}
export type SP = Promise<Record<string, string | undefined>>;
