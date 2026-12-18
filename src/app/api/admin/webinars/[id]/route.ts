import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { webinarData } from '@/lib/admin/webinars';
import { WebinarS } from '@/lib/admin/schemas';

type Ctx = { params: Promise<{ id: string }> };
async function find(id: number) {
  const w = await db.webinar.findUnique({ where: { id } });
  if (!w) throw new ApiError(404, 'Webinar not found.');
  return w;
}
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  await apiAdmin('webinars');
  return ok({ webinar: await find(paramId((await ctx.params).id)) });
});
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const u = await apiAdmin('webinars', true);
  const id = paramId((await ctx.params).id);
  const before = await find(id);
  const data = await webinarData(await body(req, WebinarS), id);
  const w = await db.webinar.update({ where: { id }, data });
  await audit(u, 'update', 'webinar', id, `Updated webinar "${w.title}"`, before, w);
  return ok({ webinar: { id } });
});
export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const u = await apiAdmin('webinars', true);
  const id = paramId((await ctx.params).id);
  const before = await find(id);
  await db.webinar.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit(u, 'delete', 'webinar', id, `Deleted webinar "${before.title}"`, before);
  return ok();
});
