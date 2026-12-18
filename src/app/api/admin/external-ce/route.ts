// Admin › External CE: list and add an entry for a learner (admin entries are approved straight away).
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin } from '@/lib/api';
import { audit } from '@/lib/audit';
import { addExternal } from '@/lib/external';
import { userScope, userInScope } from '@/lib/admin/scope';
import { ExternalS } from '@/lib/admin/schemas';

export const GET = handler(async (req: Request) => {
  const u = await apiAdmin('external');
  const status = new URL(req.url).searchParams.get('status') || undefined;
  return ok({ entries: await db.externalCe.findMany({ where: { status, user: userScope(u, 'external') }, include: { user: { select: { id: true, displayName: true, email: true } } }, orderBy: { createdAt: 'desc' } }) });
});
export const POST = handler(async (req: Request) => {
  const u = await apiAdmin('external', true);
  const b = await body(req, ExternalS);
  const target = await userInScope(u, b.userId, 'external');
  const e = await addExternal(target.id, { title: b.title!, venue: b.venue!, date: b.date!, hours: b.hours! }, null, 'admin', u.id);
  await audit(u, 'create', 'external_ce', e!.id, `Added external CE "${e!.title}" (${e!.hours} h) for ${target.displayName}`, undefined, e);
  return ok({ entry: e }, 201);
});
