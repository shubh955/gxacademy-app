// "Sync now": read attendance from BigMarker (sample data in the demo).
import { handler, ok, apiAdmin, paramId } from '@/lib/api';
import { audit } from '@/lib/audit';
import { syncBigMarker } from '@/lib/webinars';

export const POST = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('webinars', true);
  const id = paramId((await ctx.params).id);
  const r = await syncBigMarker(id);
  await audit(u, 'sync', 'webinar', id, r.message);
  return ok(r);
});
