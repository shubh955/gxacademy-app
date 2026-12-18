import { z } from 'zod';
import { submitAttempt } from '@/lib/learning';
import { handler, body, ok, apiUser, paramId } from '@/lib/api';

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiUser();
  const b = await body(req, z.object({ answers: z.record(z.array(z.number().int())) }));
  return ok(await submitAttempt(u.id, paramId((await ctx.params).id), b.answers));
});
