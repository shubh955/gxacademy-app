// The player sends the parts really played, every few seconds (8.4).
import { z } from 'zod';
import { heartbeat } from '@/lib/learning';
import { handler, body, ok, apiUser } from '@/lib/api';

const S = z.object({
  itemId: z.number().int(), position: z.number().min(0).max(1), mediaSeconds: z.number().positive().max(86400),
  ranges: z.array(z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)])).max(200),
});
export const POST = handler(async (req: Request) => {
  const u = await apiUser();
  const b = await body(req, S);
  return ok(await heartbeat(u.id, b.itemId, { ranges: b.ranges as [number, number][], position: b.position, mediaSeconds: b.mediaSeconds }));
});
