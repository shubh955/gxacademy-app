// Set/unset practice leader, or remove a member.
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { practiceInScope } from '@/lib/admin/scope';

type Ctx = { params: Promise<{ id: string; userId: string }> };
async function load(ctx: Ctx) {
  const u = await apiAdmin('practices', true);
  const p = await ctx.params;
  const id = paramId(p.id), userId = paramId(p.userId);
  const practice = await practiceInScope(u, id);
  const m = await db.practiceMember.findUnique({ where: { practiceId_userId: { practiceId: id, userId } }, include: { user: true } });
  if (!m) throw new ApiError(404, 'Member not found.');
  return { u, id, userId, practice, m };
}
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { u, id, userId, practice, m } = await load(ctx);
  const b = await body(req, z.object({ isLeader: z.boolean() }));
  await db.practiceMember.update({ where: { practiceId_userId: { practiceId: id, userId } }, data: { isLeader: b.isLeader } });
  await audit(u, 'update', 'practice_member', `${id}:${userId}`, `${b.isLeader ? 'Made' : 'Removed'} ${m.user.displayName} ${b.isLeader ? 'a leader of' : 'as leader of'} ${practice.name}`, { isLeader: m.isLeader }, { isLeader: b.isLeader });
  return ok();
});
export const DELETE = handler(async (_req: Request, ctx: Ctx) => {
  const { u, id, userId, practice, m } = await load(ctx);
  await db.practiceMember.delete({ where: { practiceId_userId: { practiceId: id, userId } } });
  await audit(u, 'delete', 'practice_member', `${id}:${userId}`, `Removed ${m.user.displayName} from ${practice.name}`, { isLeader: m.isLeader, addedAt: m.addedAt });
  return ok();
});
