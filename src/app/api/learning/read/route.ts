// Reading/listening timer: counts only while the page is visible; the server checks the time.
import { z } from 'zod';
import { readBeat } from '@/lib/learning';
import { handler, body, ok, apiUser } from '@/lib/api';

export const POST = handler(async (req: Request) => {
  const u = await apiUser();
  const b = await body(req, z.object({ courseId: z.number().int(), seconds: z.number().min(0).max(60) }));
  return ok(await readBeat(u.id, b.courseId, b.seconds));
});
