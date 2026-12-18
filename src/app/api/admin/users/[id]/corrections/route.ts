// CE correction: adds a new award row (positive or negative). Nothing is ever edited in place.
import { handler, body, ok, apiAdmin, paramId } from '@/lib/api';
import { audit } from '@/lib/audit';
import { addAward, checkBadges } from '@/lib/learning';
import { userInScope } from '@/lib/admin/scope';
import { Correction } from '@/lib/admin/schemas';

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('users', true);
  const id = paramId((await ctx.params).id);
  const target = await userInScope(u, id);
  const b = await body(req, Correction);
  const award = await addAward({
    userId: id, sourceType: 'correction', sourceId: `corr-${Date.now()}`, contentType: 'correction', title: b.title,
    structured: b.structured, unstructured: b.unstructured, durationSeconds: 0, rule: 'Admin correction', earnedOn: b.earnedOn,
    createdById: u.id, reason: b.reason,
  });
  await checkBadges(id);
  await audit(u, 'create', 'ce_award', award.id, `CE correction for ${target.displayName}: ${b.structured} structured, ${b.unstructured} unstructured (${b.reason})`, undefined, award);
  return ok({ award }, 201);
});
