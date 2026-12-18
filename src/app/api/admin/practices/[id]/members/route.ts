// Add a member to a practice.
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { practiceInScope, isScoped, userScope } from '@/lib/admin/scope';

const S = z.object({ userId: z.coerce.number().int().positive('Choose a user'), isLeader: z.boolean().default(false) });
export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('practices', true);
  const id = paramId((await ctx.params).id);
  const p = await practiceInScope(u, id);
  const b = await body(req, S);
  // Scoped admins may add users already in their scope, or users without any practice.
  const target = await db.user.findFirst({ where: { id: b.userId, deletedAt: null, ...(isScoped(u, 'practices') ? { OR: [userScope(u), { memberships: { none: {} } }] } : {}) } });
  if (!target) throw new ApiError(404, 'User not found.', { userId: 'Not found or not in your practices' });
  if (await db.practiceMember.findUnique({ where: { practiceId_userId: { practiceId: id, userId: b.userId } } })) throw new ApiError(422, 'This user is already a member.', { userId: 'Already a member' });
  const count = await db.practiceMember.count({ where: { practiceId: id } });
  if (count >= p.seats) throw new ApiError(422, `All ${p.seats} seats are used. Increase the seats first.`, { userId: 'No free seats' });
  await db.practiceMember.create({ data: { practiceId: id, userId: b.userId, isLeader: b.isLeader } });
  await audit(u, 'create', 'practice_member', `${id}:${b.userId}`, `Added ${target.displayName} to ${p.name}`);
  return ok({ ok: true }, 201);
});
