import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin } from '@/lib/api';
import { audit } from '@/lib/audit';
import { webinarData } from '@/lib/admin/webinars';
import { WebinarS } from '@/lib/admin/schemas';

export const GET = handler(async () => {
  await apiAdmin('webinars');
  return ok({ webinars: await db.webinar.findMany({ orderBy: { startsAt: 'desc' } }) });
});
export const POST = handler(async (req: Request) => {
  const u = await apiAdmin('webinars', true);
  const data = await webinarData(await body(req, WebinarS));
  const w = await db.webinar.create({ data });
  await audit(u, 'create', 'webinar', w.id, `Created webinar "${w.title}"`, undefined, w);
  return ok({ webinar: { id: w.id } }, 201);
});
