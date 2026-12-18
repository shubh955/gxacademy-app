// Subscription changes from Let's Talk Vet (8.13), if they can send webhooks.
// Body: { event: "subscription.updated", email, status: active|expiring|expired|payment_failed|cancelled, ends_at? }
import { z } from 'zod';
import { db } from '@/lib/db';
import { checkKey } from '@/lib/partner';
import { audit } from '@/lib/audit';
import { handler, ok, fail } from '@/lib/api';

const S = z.object({ event: z.string(), email: z.string().email(), status: z.enum(['active', 'expiring', 'expired', 'payment_failed', 'cancelled']), ends_at: z.string().optional() });
export const POST = handler(async (req: Request) => {
  checkKey(req);
  const raw = await req.json().catch(() => null);
  const b = S.parse(raw);
  const u = await db.user.findUnique({ where: { email: b.email.toLowerCase() } });
  let result: { status: number; body: unknown };
  if (!u) result = { status: 404, body: { error: 'User not found.' } };
  else {
    await db.user.update({ where: { id: u.id }, data: { subscriptionStatus: b.status, subscriptionEndsAt: b.ends_at ? new Date(b.ends_at) : null } });
    await audit(null, 'update', 'user', u.id, `Subscription ${b.status} (Let's Talk Vet webhook)`);
    result = { status: 200, body: { ok: true } };
  }
  await db.partnerRequest.create({ data: { direction: 'in', endpoint: 'POST /api/webhooks/letstalkvet', status: result.status, ok: result.status === 200, request: JSON.stringify(b), response: JSON.stringify(result.body) } });
  return result.status === 200 ? ok(result.body) : fail(result.status, 'User not found.');
});
