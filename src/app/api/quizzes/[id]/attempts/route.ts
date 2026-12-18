import { startAttempt } from '@/lib/learning';
import { handler, ok, apiUser, paramId } from '@/lib/api';

export const POST = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiUser();
  return ok(await startAttempt(u.id, paramId((await ctx.params).id)));
});
